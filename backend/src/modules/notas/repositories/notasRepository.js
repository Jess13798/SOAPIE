// Propósito: Acceso a datos del módulo "notas".
// Responsable de mantener separadas las reglas de este archivo.

const sql = require('mssql');
const dbHelper = require('../../../../dbHelper');
const facturacionAnulacionRepository = require('../../facturacion/repositories/facturacionAnulacionRepository');
const { registrarAuditoria } = require('../../../core/utils/auditoria');
const facturacionRepository = require('../../facturacion/repositories/facturacionServicioDespachoRepository');
const facturacionFinanciamientosRepository = require('../../facturacion/repositories/facturacionServicioFinanciamientosRepository');
const facturacionPagosRepository = require('../../facturacion/repositories/facturacionPagosRepository');
const cuentasAtencionRepository = require('../../facturacion/repositories/facturacionCuentasAtencionRepository');
const signosVitalesRepository = require('../../signos-vitales/repositories/signosVitalesRepository');

const ID_PUNTO_CARGA_CPT = 1; // GalenHos registra los CPT como "Consumo en el Servicio"
const ID_TIPO_FINANCIAMIENTO_FALLBACK = 16; // Estrategia, igual que GalenHos

const NOTA_NOT_FOUND = 'NOTA_NOT_FOUND';
const NOTA_NO_AUTORIZADA = 'NOTA_NO_AUTORIZADA';
const CARE_PLAN_RELATION_INVALID = 'CARE_PLAN_RELATION_INVALID';

/**
 * Implementa la operación "createRepositoryError".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


function createRepositoryError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
}

/**
 * Implementa la operación "bindNota".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


function bindNota(request, nota) {
    request.input('idCuenta', sql.Int, nota.idCuenta);
    request.input('idPaciente', sql.Int, nota.idPaciente);
    request.input('idEmpleado', sql.Int, nota.idEmpleado);
    request.input('idServicio', sql.Int, nota.idServicio);
    request.input('turno', sql.VarChar(10), nota.turno);
    request.input('fechaInicio', sql.DateTime, nota.fechaInicio);
    request.input('fechaFin', sql.DateTime, nota.fechaFin);
    request.input('subjetivo', sql.NVarChar(sql.MAX), nota.subjetivo);
    request.input('objetivo', sql.NVarChar(sql.MAX), nota.objetivo);
    request.input('analisis', sql.NVarChar(sql.MAX), nota.analisis);
    request.input('plan', sql.NVarChar(sql.MAX), nota.plan);
    request.input('wongBakerScore', sql.TinyInt, nota.wongBakerScore);
    request.input('intervencion', sql.NVarChar(sql.MAX), nota.intervencion);
    request.input('evaluacion', sql.NVarChar(sql.MAX), nota.evaluacion);
}

/**
 * Implementa la operación "guardarNotaCompleta".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


async function guardarNotaCompleta(nota) {
    const pool = await dbHelper.getPool();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
        let idNota = nota.idNota;
        let servicioId = null;
        let fechaHoraInicio;
        let fechaHoraFin;
        const isNewNote = !idNota;
        const notaRequest = transaction.request();
        bindNota(notaRequest, nota);

        notaRequest.input('idNota', sql.Int, idNota || null);
        const notaResult = await notaRequest.execute('dbo.usp_GuardarNotaEnfermeria');
        const notaGuardada = notaResult.recordset?.[0];

        if (!notaGuardada) {
            throw createRepositoryError(
                NOTA_NO_AUTORIZADA,
                'Solo la enfermera que creó la nota puede editarla o firmarla.',
            );
        }

        idNota = notaGuardada.IdNotaEnfermeria;
        servicioId = notaGuardada.IdServicio ?? null;
        fechaHoraInicio = notaGuardada.FechaHoraInicio;
        fechaHoraFin = notaGuardada.FechaHoraFin;

        const vitalesRegistrados = await signosVitalesRepository.guardarSignosVitalesEnTransaccion(
            transaction,
            idNota,
            nota,
            isNewNote,
        );

        // Consultar servicios planificados existentes para detectar cuáles se eliminaron
        // o conservar los IdOrden ya creados en GalenHos (evita duplicar órdenes y permite anular)
        const serviciosExistentesReq = transaction.request();
        serviciosExistentesReq.input('IdNotaEnfermeria', sql.Int, idNota);
        const resPrev = await serviciosExistentesReq.execute('dbo.usp_ObtenerPlanServiciosNota');
        const serviciosPrevios = resPrev.recordset || [];

        const mapaPrevios = new Map();
        for (const prev of serviciosPrevios) {
            mapaPrevios.set(Number(prev.IdProducto), {
                idOrden: prev.IdOrden ? Number(prev.IdOrden) : null,
                cantidad: Number(prev.Cantidad) || 1,
                idAtencionDiagnostico: prev.IdAtencionDiagnostico == null
                    ? null
                    : Number(prev.IdAtencionDiagnostico),
                codigoCIE10: prev.CodigoCIE10 || null,
                estadoFacturacion: prev.IdEstadoFacturacion == null
                    ? null
                    : Number(prev.IdEstadoFacturacion),
            });
        }

        const productosNuevosSet = new Set(nota.serviciosPlanificados.map(servicio => Number(servicio.id)));

        // Anular en GalenHos las órdenes de servicios CPT que fueron retirados del plan
        for (const [idProdPrev, servicioPrevio] of mapaPrevios.entries()) {
            if (!productosNuevosSet.has(idProdPrev) && servicioPrevio.idOrden) {
                await facturacionAnulacionRepository.anularOrdenServicio({
                    idOrden: servicioPrevio.idOrden,
                    idEmpleado: nota.idEmpleado || 1,
                    observaciones: `CPT ${idProdPrev} eliminado de nota SOAPIE ${idNota}`,
                }, transaction);
            }
        }

        const serviciosRequest = transaction.request();
        serviciosRequest.input('idNotaPlanServicio', sql.Int, idNota);
        await serviciosRequest.query(`
            DELETE FROM dbo.NotaEnfermeriaPlanServicio
            WHERE IdNotaEnfermeria = @idNotaPlanServicio;
        `);

        let financiamientoCuenta = null;
        if (nota.idCuenta && nota.serviciosPlanificados.length > 0) {
            financiamientoCuenta = await cuentasAtencionRepository.obtenerFinanciamientoCuenta(
                nota.idCuenta,
                transaction,
            );
            if (!financiamientoCuenta) {
                throw createRepositoryError(
                    'CPT_FINANCING_REQUIRED',
                    'No se pudo determinar el financiamiento de la cuenta para registrar los CPT en GalenHos.',
                );
            }
        }

        const metadataServiciosCpt = { ...nota, idServicio: servicioId || nota.idServicio };
        for (const servicio of nota.serviciosPlanificados) {
            const idProd = typeof servicio === 'object' && servicio !== null ? Number(servicio.id) : Number(servicio);
            const servicioPrevio = mapaPrevios.get(idProd) || null;
            await insertarServicioPlanificado(
                transaction,
                idNota,
                servicio,
                metadataServiciosCpt,
                servicioPrevio,
                financiamientoCuenta,
            );
        }

        // Vincular balances hídricos que se hayan creado en la misma atención
        // mientras la nota aún no tenía IdNota generado (evita duplicados o nulos).
        if (nota.idCuenta) {
            try {
                const balanceRequest = transaction.request();
                balanceRequest.input('idNotaBalance', sql.Int, idNota);
                balanceRequest.input('idCuentaBalance', sql.Int, nota.idCuenta);
                balanceRequest.input('fechaNotaBalance', sql.Date, fechaHoraInicio || new Date());
                await balanceRequest.query(`
                    IF OBJECT_ID(N'dbo.BalanceHidrico', N'U') IS NOT NULL
                    BEGIN
                        UPDATE dbo.BalanceHidrico
                        SET IdNota = @idNotaBalance
                        WHERE IdCuenta = @idCuentaBalance
                          AND Fecha = @fechaNotaBalance
                          AND IdNota IS NULL;
                    END
                `);
            } catch {
                // No rompe la nota si la tabla de balance aún no existe
            }
        }

        const carePlanRequest = transaction.request();
        carePlanRequest.input('IdNotaEnfermeria', sql.Int, idNota);
        await carePlanRequest.execute('dbo.usp_LimpiarDiagnosticosNandaNota');

        for (const diagnosis of nota.planCuidados) {
            await saveDiagnosis(transaction, idNota, diagnosis.idNANDA, diagnosis.comentario);
        }

        const serviciosGuardadosRequest = transaction.request();
        serviciosGuardadosRequest.input('IdNotaEnfermeria', sql.Int, idNota);
        const serviciosGuardadosResult = await serviciosGuardadosRequest.execute('dbo.usp_ObtenerPlanServiciosNota');
        const serviciosPlanificados = (serviciosGuardadosResult.recordset || []).map(servicio => ({
            id: Number(servicio.IdProducto),
            codigo: servicio.CodigoServicio,
            nombre: servicio.NombreServicio,
            cantidad: Number(servicio.Cantidad) || 1,
            idAtencionDiagnostico: servicio.IdAtencionDiagnostico == null
                ? null
                : Number(servicio.IdAtencionDiagnostico),
            codigoCIE10: servicio.CodigoCIE10 || null,
            idOrden: servicio.IdOrden == null ? null : Number(servicio.IdOrden),
            estadoFacturacion: servicio.IdEstadoFacturacion == null
                ? null
                : Number(servicio.IdEstadoFacturacion),
        }));

        await transaction.commit();
        return {
            id: idNota,
            vitalesRegistrados,
            servicioId,
            fechaHoraInicio,
            fechaHoraFin,
            serviciosPlanificados,
        };
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

/**
 * Implementa la operación "saveDiagnosis".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */

async function saveDiagnosis(transaction, idNota, idNANDA) {
    const request = transaction.request();
    request.input('IdNotaEnfermeria', sql.Int, idNota);
    request.input('IdNANDA', sql.Int, idNANDA);
    await request.execute('dbo.usp_GuardarDiagnosticoNandaNota');
}

async function obtenerDiagnosticoAtencion(transaction, idCuenta, idAtencionDiagnostico) {
    const request = transaction.request();
    request.input('idCuentaDiagnostico', sql.Int, idCuenta);
    request.input('idAtencionDiagnostico', sql.Int, idAtencionDiagnostico ?? null);
    const result = await request.query(`
        SELECT TOP (1)
            ad.IdAtencionDiagnostico,
            ad.IdDiagnostico,
            d.CodigoCIE10
        FROM dbo.Atenciones AS a
        INNER JOIN dbo.AtencionesDiagnosticos AS ad
            ON ad.IdAtencion = a.IdAtencion
        INNER JOIN dbo.SubclasificacionDiagnosticos AS s
            ON s.IdSubclasificacionDx = ad.IdSubclasificacionDx
        INNER JOIN dbo.Diagnosticos AS d
            ON d.IdDiagnostico = ad.IdDiagnostico
        WHERE a.IdCuentaAtencion = @idCuentaDiagnostico
          AND (
              @idAtencionDiagnostico IS NULL
              OR ad.IdAtencionDiagnostico = @idAtencionDiagnostico
          )
        ORDER BY
            CASE s.Codigo
                WHEN 'D' THEN 1
                WHEN 'R' THEN 2
                WHEN 'P' THEN 3
                ELSE 4
            END,
            ad.IdAtencionDiagnostico;
    `);
    return result.recordset?.[0] ?? null;
}

async function actualizarConsumosCpt(transaction, idCuenta, delta) {
    if (!idCuenta || !delta) return;

    const request = transaction.request();
    request.input('idCuentaConsumo', sql.Int, idCuenta);
    request.input('idPtoCargaConsumo', sql.Int, ID_PUNTO_CARGA_CPT);
    const result = await request.query(`
        SELECT TotalConsumos, TotalPagos, TotalPagosReembolso
        FROM dbo.FacturacionCuentasAtencionPtos WITH(UPDLOCK, HOLDLOCK)
        WHERE IdCuentaAtencion = @idCuentaConsumo
          AND idPuntoCarga = @idPtoCargaConsumo;
        `);
    const registro = result.recordset?.[0];
    if (!registro && delta < 0) return;

    await cuentasAtencionRepository.actualizarCuentasAtencionPtos({
        esNueva: !registro,
        idCuentaAtencion: idCuenta,
        idPuntoCarga: ID_PUNTO_CARGA_CPT,
        totalConsumos: Math.max(0, (Number(registro?.TotalConsumos) || 0) + delta),
        totalPagos: Number(registro?.TotalPagos) || 0,
        totalPagosReembolso: Number(registro?.TotalPagosReembolso) || 0,
    }, transaction);
}

async function obtenerFechaHoraServidorCpt(transaction) {
    const result = await transaction.request().query(`
        SELECT GETDATE() AS FechaHoraServidor;
        `);
    const fechaHora = result.recordset?.[0]?.FechaHoraServidor;
    if (!(fechaHora instanceof Date) || Number.isNaN(fechaHora.getTime())) {
        throw createRepositoryError(
            'CPT_SERVER_TIME_UNAVAILABLE',
            'No se pudo obtener la fecha y hora de SQL Server para registrar el CPT.',
        );
    }
    return fechaHora;
}

async function actualizarServicioCptExistente(transaction, idOrden, idProducto, cantidad, idDiagnostico, metadata) {
    const request = transaction.request();
    request.input('idOrdenCpt', sql.Int, idOrden);
    request.input('idProductoCpt', sql.Int, idProducto);
    const result = await request.query(`
        SELECT
        orden.IdEstadoFacturacion,
            despacho.Cantidad,
            despacho.Precio,
            despacho.idDiagnostico
        FROM dbo.FactOrdenServicio AS orden WITH(UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.FacturacionServicioDespacho AS despacho WITH(UPDLOCK, HOLDLOCK)
            ON despacho.idOrden = orden.IdOrden
        WHERE orden.IdOrden = @idOrdenCpt
          AND despacho.IdProducto = @idProductoCpt;
        `);
    const despacho = result.recordset?.[0];
    if (!despacho) {
        throw createRepositoryError(
            'CPT_ORDER_NOT_FOUND',
            `No se encontró el despacho del CPT ${idProducto} para la orden ${idOrden}.`,
        );
    }

    const estado = despacho.IdEstadoFacturacion == null
        ? null
        : Number(despacho.IdEstadoFacturacion);
    const cantidadAnterior = Number(despacho.Cantidad);
    const cantidadCambio = cantidad !== cantidadAnterior;
    const diagnosticoCambio = Number(despacho.idDiagnostico) !== idDiagnostico;
    if (!cantidadCambio && !diagnosticoCambio) return;

    if (estado === 4 && cantidadCambio) {
        throw createRepositoryError(
            'CPT_QUANTITY_LOCKED',
            `No se puede cambiar la cantidad del CPT ${idProducto} porque su orden ya está pagada.`,
        );
    }
    if (!Number.isInteger(estado) || estado === 9) {
        throw createRepositoryError(
            'CPT_ORDER_NOT_EDITABLE',
            `No se puede modificar el CPT ${idProducto} porque la orden está en estado ${estado}.`,
        );
    }

    const precio = Number(despacho.Precio) || 0;
    const updateRequest = transaction.request();
    updateRequest.input('idOrdenCptUpdate', sql.Int, idOrden);
    updateRequest.input('idProductoCptUpdate', sql.Int, idProducto);
    updateRequest.input('cantidadCptUpdate', sql.Int, cantidad);
    updateRequest.input('totalCptUpdate', sql.Money, precio * cantidad);
    updateRequest.input('diagnosticoCptUpdate', sql.Int, idDiagnostico);
    const updateResult = await updateRequest.query(`
        UPDATE dbo.FacturacionServicioDespacho
        SET Cantidad = @cantidadCptUpdate,
            Total = @totalCptUpdate,
            idDiagnostico = @diagnosticoCptUpdate
        WHERE idOrden = @idOrdenCptUpdate
          AND IdProducto = @idProductoCptUpdate;
        SELECT @@ROWCOUNT AS FilasActualizadas;
        `);
    if (updateResult.recordset?.[0]?.FilasActualizadas !== 1) {
        throw createRepositoryError(
            'CPT_ORDER_UPDATE_FAILED',
            `No se pudo actualizar el despacho del CPT ${idProducto}.`,
        );
    }

    if (cantidadCambio && estado !== 4) {
        await actualizarConsumosCpt(
            transaction,
            metadata.idCuenta,
            precio * (cantidad - cantidadAnterior),
        );
    }
    await registrarAuditoria({
        idEmpleado: metadata.idEmpleado,
        accion: 'M',
        idRegistro: idOrden,
        tabla: 'FacturacionServicioDespacho',
        idListItem: 0,
        observaciones: `CPT ${idProducto} modificado desde nota SOAPIE`,
        throwOnError: true,
    }, transaction);
}

async function insertarServicioPlanificado(transaction, idNota, servicio, metadata = {}, servicioPrevio = null, financiamiento = null) {
    const idProducto = typeof servicio === 'object' && servicio !== null ? Number(servicio.id) : Number(servicio);
    const cantidad = typeof servicio === 'object' && servicio !== null ? (Number(servicio.cantidad) || 1) : 1;
    const idAtencionDiagnosticoParam = typeof servicio === 'object' && servicio !== null ? servicio.idAtencionDiagnostico : null;

    if (!metadata.idCuenta) {
        throw createRepositoryError(
            'CPT_ACCOUNT_REQUIRED',
            `No se puede registrar el CPT ${idProducto} en SISGalen porque la nota no tiene una cuenta de atención.`,
        );
    }

    const idDiagnosticoSolicitado = idAtencionDiagnosticoParam
        ?? servicioPrevio?.idAtencionDiagnostico
        ?? null;
    const diagnostico = await obtenerDiagnosticoAtencion(
        transaction,
        metadata.idCuenta,
        idDiagnosticoSolicitado,
    );
    if (!diagnostico) {
        throw createRepositoryError(
            idDiagnosticoSolicitado ? 'CPT_DIAGNOSIS_INVALID' : 'CPT_DIAGNOSIS_REQUIRED',
            idDiagnosticoSolicitado
                ? `El diagnóstico seleccionado para el CPT ${idProducto} no pertenece a la cuenta de atención.`
                : `La cuenta de atención no tiene diagnósticos para asociar al CPT ${idProducto}.`,
        );
    }

    let idOrdenAsignado = servicioPrevio?.idOrden || null;
    if (idOrdenAsignado) {
        await actualizarServicioCptExistente(
            transaction,
            idOrdenAsignado,
            idProducto,
            cantidad,
            Number(diagnostico.IdDiagnostico),
            metadata,
        );
    } else {
        const idTipoFinanciamiento = Number(financiamiento?.idTipoFinanciamiento)
            || ID_TIPO_FINANCIAMIENTO_FALLBACK;
        const idFuenteFinanciamiento = financiamiento?.idFuenteFinanciamiento ?? null;
        const generaPago = Number(financiamiento?.generaPago) === 1;

        const precioRequest = transaction.request();
        precioRequest.input('idProductoDespacho', sql.Int, idProducto);
        precioRequest.input('idTipoFinanciamientoDespacho', sql.Int, idTipoFinanciamiento);
        const precioResult = await precioRequest.query(`
            SELECT PrecioUnitario, SeUsaSinPrecio
            FROM dbo.FactCatalogoServiciosHosp
            WHERE IdProducto = @idProductoDespacho
              AND IdTipoFinanciamiento = @idTipoFinanciamientoDespacho
              AND Activo = 1;
        `);
        const filaPrecio = precioResult.recordset?.[0] || null;
        const precio = Number(filaPrecio?.PrecioUnitario) || 0;
        const usaSinPrecio = Boolean(filaPrecio?.SeUsaSinPrecio);
        const precioValido = Boolean(filaPrecio) && (precio > 0 || usaSinPrecio);

        if (!precioValido) {
            throw createRepositoryError(
                'CPT_PRICE_UNAVAILABLE',
                `No se puede registrar el CPT ${idProducto} en GalenHos: no tiene precio activo ni está marcado SeUsaSinPrecio para el financiamiento ${idTipoFinanciamiento}.`,
            );
        } else {
            // 1. Crea la cabecera de la orden en GalenHos (dbo.FactOrdenServicioAgregar1)
            //    usando la fecha/hora del servidor SQL y el punto de carga 1 (Consumo en el Servicio).
            const fechaHoraServidor = await obtenerFechaHoraServidorCpt(transaction);
            const galenRequest = transaction.request();
            galenRequest.output('IdOrden', sql.Int);
            galenRequest.input('IdPuntoCarga', sql.Int, ID_PUNTO_CARGA_CPT);
            galenRequest.input('IdPaciente', sql.Int, metadata.idPaciente);
            galenRequest.input('IdCuentaAtencion', sql.Int, metadata.idCuenta);
            galenRequest.input('IdServicioPaciente', sql.Int, metadata.idServicio || null);
            galenRequest.input('idTipoFinanciamiento', sql.Int, idTipoFinanciamiento);
            galenRequest.input('idFuenteFinanciamiento', sql.Int, idFuenteFinanciamiento);
            galenRequest.input('FechaCreacion', sql.DateTime, fechaHoraServidor);
            galenRequest.input('IdUsuario', sql.Int, metadata.idEmpleado || 1);
            galenRequest.input('FechaDespacho', sql.DateTime, fechaHoraServidor);
            galenRequest.input('IdUsuarioDespacho', sql.Int, metadata.idEmpleado || 1);
            galenRequest.input('IdEstadoFacturacion', sql.Int, 1);
            galenRequest.input('FechaHoraRealizaCpt', sql.DateTime, fechaHoraServidor);
            galenRequest.input('IdUsuarioAuditoria', sql.Int, metadata.idEmpleado || 1);

            const spResult = await galenRequest.execute('dbo.FactOrdenServicioAgregar1');
            const idOrden = spResult.output?.IdOrden;

            if (!Number.isInteger(Number(idOrden)) || Number(idOrden) < 1) {
                throw createRepositoryError(
                    'CPT_ORDER_CREATION_FAILED',
                    `GalenHos no devolvió un IdOrden al registrar el CPT ${idProducto}.`,
                );
            }

            idOrdenAsignado = Number(idOrden);

            // Despacho oficial del CPT mediante el procedimiento de SIGH
            await facturacionRepository.agregarServicioDespacho({
                idOrden: idOrdenAsignado,
                idProducto,
                cantidad,
                precio,
                total: precio * cantidad,
                labConfHIS: '',
                grupoHIS: 0,
                subGrupoHIS: 0,
                idUsuarioAuditoria: metadata.idEmpleado || 1,
                idReceta: metadata.idReceta ?? null,
                idDiagnostico: Number(diagnostico.IdDiagnostico),
            }, transaction);

            if (generaPago) {
                // Particular
                const idOrdenPago = await facturacionPagosRepository.agregarOrdenServicioPago({
                    idComprobantePago: null,
                    idOrden: idOrdenAsignado,
                    fechaCreacion: fechaHoraServidor,
                    idUsuario: metadata.idEmpleado || 1,
                    idEstadoFacturacion: 1,
                    importeExonerado: 0,
                    idUsuarioExonera: null,
                    idUsuarioAuditoria: metadata.idEmpleado || 1,
                }, transaction);

                if (!Number.isInteger(Number(idOrdenPago)) || Number(idOrdenPago) < 1) {
                    throw createRepositoryError(
                        'CPT_PAYMENT_ORDER_CREATION_FAILED',
                        `GalenHos no devolvió un IdOrdenPago al registrar el CPT particular ${idProducto}.`,
                    );
                }
                await facturacionPagosRepository.agregarServicioPago({
                    idOrdenPago,
                    idProducto,
                    cantidad,
                    precio,
                    total: precio * cantidad,
                    idUsuarioAuditoria: metadata.idEmpleado || 1,
                }, transaction);
            } else {
                // SIS, Estrategia, Convenios
                await facturacionFinanciamientosRepository.agregarServicioFinanciamiento({
                    idOrden: idOrdenAsignado,
                    idProducto,
                    idTipoFinanciamiento,
                    idFuenteFinanciamiento,
                    cantidadFinanciada: cantidad,
                    precioFinanciado: precio,
                    totalFinanciado: precio * cantidad,
                    fechaAutoriza: fechaHoraServidor,
                    idUsuarioAutoriza: metadata.idEmpleado || 1,
                    idUsuarioAuditoria: metadata.idEmpleado || 1,
                }, transaction);
            }

            // Auditoría oficial de GalenHos
            await registrarAuditoria({
                idEmpleado: metadata.idEmpleado,
                accion: 'A',
                idRegistro: idOrdenAsignado,
                tabla: 'FactOrdenServicio',
                idListItem: 0,
                observaciones: `CPT ${idProducto} generado desde nota enfermeria`,
                throwOnError: true,
            }, transaction);

            // Actualizar saldos por punto de carga (1 = Consumo en el Servicio)
            if (precio > 0) {
                await actualizarConsumosCpt(
                    transaction,
                    metadata.idCuenta,
                    precio * cantidad,
                );
            }
        }
    }

    const request = transaction.request();
    request.input('idNotaPlanServicio', sql.Int, idNota);
    request.input('idProductoPlanServicio', sql.Int, idProducto);
    request.input('idOrdenPlanServicio', sql.Int, idOrdenAsignado || null);
    request.input('cantidadPlanServicio', sql.Int, servicio.cantidad);
    request.input('codigoCIE10PlanServicio', sql.VarChar(10), diagnostico.CodigoCIE10);
    const result = await request.query(`
        INSERT INTO dbo.NotaEnfermeriaPlanServicio(
            IdNotaEnfermeria, IdProducto, CodigoServicio, NombreServicio, IdOrden,
            Cantidad, CodigoCIE10
        )
        SELECT
        @idNotaPlanServicio,
        servicio.IdProducto,
            servicio.Codigo,
            servicio.Nombre,
            @idOrdenPlanServicio,
            @cantidadPlanServicio,
            @codigoCIE10PlanServicio
        FROM dbo.FactCatalogoServicios AS servicio
        WHERE servicio.IdProducto = @idProductoPlanServicio
          AND servicio.idEstado = 1;

        SELECT @@ROWCOUNT AS FilasInsertadas;
        `);

    if (result.recordset[0].FilasInsertadas !== 1) {
        throw createRepositoryError(
            'PLAN_SERVICE_INVALID',
            'Uno de los servicios seleccionados no existe o ya no está activo en el catálogo.',
        );
    }
}

/**
 * Implementa la operación "getAllNotas".
 * Mantiene aislada la responsabilidad principavl de este archivo.
 */


async function getAllNotas() {
    return dbHelper.executeProcedure('dbo.usp_ObtenerNotasEnfermeria', [
        { name: 'IdPaciente', type: sql.Int, value: null },
    ]);
}

/**
 * Implementa la operación "getNotasPorPaciente".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */

async function getNotasPorPaciente(idPaciente) {
    return dbHelper.executeProcedure('dbo.usp_ObtenerNotasEnfermeria', [
        { name: 'IdPaciente', type: sql.Int, value: idPaciente },
    ]);
}

/**
 * Implementa la operación "getHistorialVitals".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */

async function getHistorialVitals(idNota, limit = 10, offset = 0) {
    return signosVitalesRepository.getHistorialVitals(idNota, limit, offset);
}

/**
 * Implementa la operación "getHistorialVitalsPorAtencion".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */

async function getHistorialVitalsPorAtencion(idCuenta, limit = 10, offset = 0) {
    return signosVitalesRepository.getHistorialVitalsPorAtencion(idCuenta, limit, offset);
}

async function deleteNotaById(idNota, idEmpleado = 1) {
    const pool = await dbHelper.getPool();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
        // Anular en GalenHos todos los CPTs asociados a esta nota antes de eliminarlos
        const ordenesRequest = transaction.request();
        ordenesRequest.input('IdNotaEnfermeria', sql.Int, idNota);
        let ordenesResult;
        try {
            ordenesResult = await ordenesRequest.execute('dbo.usp_ObtenerPlanServiciosNota');
        } catch {
            // Tabla no presente en versiones previas de BD
        }

        for (const row of (ordenesResult?.recordset || [])) {
            if (row.IdOrden) {
                await facturacionAnulacionRepository.anularOrdenServicio({
                    idOrden: Number(row.IdOrden),
                    idEmpleado: idEmpleado || 1,
                    observaciones: `Eliminación total de nota SOAPIE ${idNota}`,
                }, transaction);
            }
        }

        const request = transaction.request();
        request.input('IdNotaEnfermeria', sql.Int, idNota);
        await request.execute('dbo.usp_EliminarNotaEnfermeria');
        await transaction.commit();
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

module.exports = {
    guardarNotaCompleta,
    getNotasPorPaciente,
    getAllNotas,
    getHistorialVitals,
    getHistorialVitalsPorAtencion,
    deleteNotaById,
    CARE_PLAN_RELATION_INVALID,
    NOTA_NOT_FOUND,
};
