-- =============================================================================
-- Script consolidado de Procedimientos Almacenados del Modulo de Enfermeria
-- Base de datos: GALENHOS2 / sigh (SQL Server)
-- Ejecutar manualmente en SSMS despues de un reinicio/restauracion de la BD.
-- =============================================================================

-- 1. Obtener notas de enfermeria (todas o filtradas por IdPaciente)
IF OBJECT_ID(N'dbo.usp_ObtenerNotasEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerNotasEnfermeria;
GO

CREATE PROCEDURE dbo.usp_ObtenerNotasEnfermeria
    @IdPaciente INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    WITH PlanRows AS (
        SELECT
            nocPlan.IdNotaEnfermeria,
            nocPlan.IdNANDA,
            nocPlan.IdNOC,
            nocPlan.Meta AS NOCMeta,
            nocPlan.ResultadoObservado AS NOCResultadoObservado,
            CAST(NULL AS INT) AS IdNIC,
            CAST(NULL AS BIT) AS NICRealizada,
            CAST(NULL AS NVARCHAR(500)) AS NICMotivo
        FROM dbo.NotaEnfermeriaPlanNOC AS nocPlan
        UNION ALL
        SELECT
            nicPlan.IdNotaEnfermeria,
            nicPlan.IdNANDA,
            CAST(NULL AS INT) AS IdNOC,
            CAST(NULL AS NVARCHAR(500)) AS NOCMeta,
            CAST(NULL AS NVARCHAR(500)) AS NOCResultadoObservado,
            nicPlan.IdNIC,
            nicPlan.Realizada AS NICRealizada,
            nicPlan.Motivo AS NICMotivo
        FROM dbo.NotaEnfermeriaPlanNIC AS nicPlan
    )
    SELECT
        n.IdNotaEnfermeria,
        n.IdCuenta,
        n.IdPaciente,
        n.IdEmpleado,
        n.IdServicio,
        servicio.Nombre AS NombreServicio,
        n.Turno,
        n.Fecha_Hora_Inicio,
        n.Fecha_Hora_Fin,
        n.Subjetivo,
        n.Objetivo,
        n.Analisis,
        n.Plan_,
        n.WongBakerScore,
        n.Intervencion,
        n.Evaluacion,
        LTRIM(RTRIM(
            ISNULL(e.ApellidoPaterno, '') + ' ' +
            ISNULL(e.ApellidoMaterno, '') + ' ' +
            ISNULL(e.Nombres, '')
        )) AS EnfermeraNombre,
        vital.Peso,
        vital.Talla,
        vital.P_Cefalico,
        vital.P_Abdominal,
        vital.Hemoglucotest,
        vital.Presion_Arterial,
        vital.Frec_Cardiaca,
        vital.Frec_Respiratoria,
        vital.Temperatura,
        vital.Saturacion,
        diagnosticoNota.IdNANDA AS PlanIdNANDA,
        diagnosticoNota.Comentario AS PlanComentarioNANDA,
        nanda.Codigo AS PlanCodigoNANDA,
        nanda.Diagnostico AS PlanDiagnosticoNANDA,
        noc.IdNOC AS PlanIdNOC,
        noc.Codigo AS PlanCodigoNOC,
        noc.Resultado AS PlanResultadoNOC,
        CAST(NULL AS NVARCHAR(200)) AS PlanEscalaLikertNOC,
        cuidado.NOCMeta AS PlanMetaNOC,
        cuidado.NOCResultadoObservado AS PlanEvaluacionNOC,
        nic.IdNIC AS PlanIdNIC,
        nic.Codigo AS PlanCodigoNIC,
        nic.Intervencion AS PlanIntervencionNIC,
        cuidado.NICRealizada AS PlanNICRealizada,
        cuidado.NICMotivo AS PlanNICMotivo,
        servicioPlan.IdProducto AS PlanServicioId,
        servicioPlan.CodigoServicio AS PlanServicioCodigo,
        servicioPlan.NombreServicio AS PlanServicioNombre,
        servicioPlan.IdOrden AS PlanServicioIdOrden,
        COALESCE(despachoPlan.Cantidad, servicioPlan.Cantidad) AS PlanServicioCantidad,
        diagnosticoAtencionPlan.IdAtencionDiagnostico AS PlanServicioIdAtencionDiagnostico,
        COALESCE(
            diagnosticoDirectoPlan.CodigoCIE10,
            diagnosticoPlan.CodigoCIE10,
            servicioPlan.CodigoCIE10
        ) AS PlanServicioCodigoCIE10,
        ordenServicio.IdEstadoFacturacion AS PlanServicioEstadoFacturacion
    FROM dbo.NotaEnfermeria AS n
    LEFT JOIN dbo.Empleados AS e
        ON e.IdEmpleado = n.IdEmpleado
    LEFT JOIN dbo.Servicios AS servicio
        ON servicio.IdServicio = n.IdServicio
    OUTER APPLY (
        SELECT TOP (1) sv.*
        FROM dbo.NotaEnfermeriaSignosVitales AS sv
        WHERE sv.IdNotaEnfermeria = n.IdNotaEnfermeria
        ORDER BY sv.Fecha_Hora DESC, sv.IdSignoVital DESC
    ) AS vital
    LEFT JOIN dbo.NotaEnfermeriaDiagnostico AS diagnosticoNota
        ON diagnosticoNota.IdNotaEnfermeria = n.IdNotaEnfermeria
    LEFT JOIN dbo.Catalogo_NANDA AS nanda
        ON nanda.IdNANDA = diagnosticoNota.IdNANDA
    LEFT JOIN PlanRows AS cuidado
        ON cuidado.IdNotaEnfermeria = diagnosticoNota.IdNotaEnfermeria
       AND cuidado.IdNANDA = diagnosticoNota.IdNANDA
    LEFT JOIN dbo.Catalogo_NOC AS noc
        ON noc.IdNOC = cuidado.IdNOC
    LEFT JOIN dbo.Catalogo_NIC AS nic
        ON nic.IdNIC = cuidado.IdNIC
    LEFT JOIN dbo.NotaEnfermeriaPlanServicio AS servicioPlan
        ON servicioPlan.IdNotaEnfermeria = n.IdNotaEnfermeria
    LEFT JOIN dbo.FactOrdenServicio AS ordenServicio
        ON ordenServicio.IdOrden = servicioPlan.IdOrden
    LEFT JOIN dbo.FacturacionServicioDespacho AS despachoPlan
        ON despachoPlan.idOrden = servicioPlan.IdOrden
       AND despachoPlan.IdProducto = servicioPlan.IdProducto
    LEFT JOIN dbo.AtencionesDiagnosticos AS diagnosticoAtencionPlan
        ON diagnosticoAtencionPlan.IdAtencionDiagnostico = despachoPlan.idDiagnostico
    LEFT JOIN dbo.Diagnosticos AS diagnosticoDirectoPlan
        ON diagnosticoDirectoPlan.IdDiagnostico = despachoPlan.idDiagnostico
    LEFT JOIN dbo.Diagnosticos AS diagnosticoPlan
        ON diagnosticoPlan.IdDiagnostico = diagnosticoAtencionPlan.IdDiagnostico
    WHERE (@IdPaciente IS NULL OR n.IdPaciente = @IdPaciente)
    ORDER BY n.Fecha_Hora_Inicio DESC, n.IdNotaEnfermeria DESC;
END
GO

-- 2. Obtener historial paginado de signos vitales (por nota o por cuenta)
IF OBJECT_ID(N'dbo.usp_ObtenerHistorialSignosVitales', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerHistorialSignosVitales;
GO

CREATE PROCEDURE dbo.usp_ObtenerHistorialSignosVitales
    @IdNotaEnfermeria INT = NULL,
    @IdCuenta INT = NULL,
    @Offset INT = 0,
    @Limit INT = 10
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        sv.IdSignoVital,
        sv.IdNotaEnfermeria,
        sv.IdCuentaatencion,
        sv.Fecha_Hora,
        sv.IdEmpleado,
        LTRIM(RTRIM(
            ISNULL(e.ApellidoPaterno, '') + ' ' +
            ISNULL(e.ApellidoMaterno, '') + ' ' +
            ISNULL(e.Nombres, '')
        )) AS EnfermeraNombre,
        sv.Peso,
        sv.Talla,
        sv.P_Cefalico,
        sv.P_Abdominal,
        sv.Hemoglucotest,
        sv.Presion_Arterial,
        sv.Frec_Cardiaca,
        sv.Frec_Respiratoria,
        sv.Temperatura,
        sv.Saturacion
    FROM dbo.NotaEnfermeriaSignosVitales AS sv
    LEFT JOIN dbo.Empleados AS e
        ON e.IdEmpleado = sv.IdEmpleado
    WHERE (@IdNotaEnfermeria IS NULL OR sv.IdNotaEnfermeria = @IdNotaEnfermeria)
      AND (@IdCuenta IS NULL OR sv.IdCuentaatencion = @IdCuenta)
    ORDER BY sv.Fecha_Hora DESC, sv.IdSignoVital DESC
    OFFSET @Offset ROWS
    FETCH NEXT @Limit ROWS ONLY;
END
GO

-- 3. Obtener pacientes hospitalizados y camas por servicio
IF OBJECT_ID(N'dbo.usp_ObtenerPacientesPorServicio', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerPacientesPorServicio;
GO

CREATE PROCEDURE dbo.usp_ObtenerPacientesPorServicio
    @ServicioId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT *
    FROM (
        SELECT DISTINCT
            c.IdCama,
            s.IdProducto,
            p.IdPaciente,
            CASE
                WHEN p.IdPaciente IS NULL THEN NULL
                ELSE a.IdCuentaAtencion
            END AS IdCuentaAtencion,
            REPLACE(c.Codigo, ' ', '') AS Codigo,
            ec.Descripcion AS estadoCama,
            t.Descripcion AS TipoCama,
            UPPER(LTRIM(RTRIM(
                ISNULL(p.ApellidoPaterno, '') + ' ' +
                ISNULL(p.ApellidoMaterno, '') + ' ' +
                ISNULL(p.PrimerNombre, '') + ' ' +
                ISNULL(p.SegundoNombre, '') + ' ' +
                ISNULL(p.TercerNombre, '')
            ))) AS Pacientes,
            p.NroDocumento AS Dni,
            p.NroHistoriaClinica,
            p.IdTipoSexo,
            ed.Edad,
            ed.TipoEdad,
            s.IdServicio,
            s.IdEspecialidad,
            s.Nombre,
            est.FechaOcupacion AS FechaIngresoServicio,
            est.HoraOcupacion AS HoraIngresoServicio,
            ROW_NUMBER() OVER (
                PARTITION BY REPLACE(c.Codigo, ' ', '')
                ORDER BY CASE WHEN c.IdEstadoCama = 1 THEN 2 ELSE 1 END
            ) AS rn
        FROM Camas c
        LEFT JOIN EstadosCama ec ON ec.IdEstadoCama = c.IdEstadoCama
        LEFT JOIN TiposCama t ON t.IdTipoCama = c.IdTiposCama
        LEFT JOIN Pacientes p ON p.IdPaciente = c.IdPaciente
        LEFT JOIN Servicios s ON s.IdServicio = c.IdServicioPropietario
        LEFT JOIN (
            SELECT a.IdPaciente, MAX(a.IdAtencion) AS IdCuentaAtencion
            FROM Atenciones a
            WHERE a.IdTipoServicio IN (3)
            GROUP BY a.IdPaciente
        ) a ON a.IdPaciente = c.IdPaciente
        LEFT JOIN (
            SELECT IdPaciente, Edad, TipoEdad
            FROM (
                SELECT a.IdPaciente, a.Edad,
                    tp.Descripcion AS TipoEdad,
                    ROW_NUMBER() OVER (
                        PARTITION BY a.IdPaciente
                        ORDER BY a.Edad DESC
                    ) AS rn
                FROM Atenciones a WITH (NOLOCK)
                INNER JOIN TiposEdad tp ON tp.IdTipoEdad = a.IdTipoEdad
                WHERE IdTipoServicio = 3
            ) x
            WHERE rn = 1
        ) ed ON ed.IdPaciente = p.IdPaciente
        LEFT JOIN (
            SELECT IdAtencion, IdServicio, FechaOcupacion, HoraOcupacion
            FROM (
                SELECT
                    e.IdAtencion,
                    e.IdServicio,
                    e.FechaOcupacion,
                    e.HoraOcupacion,
                    ROW_NUMBER() OVER (
                        PARTITION BY e.IdAtencion, e.IdServicio
                        ORDER BY e.Secuencia DESC
                    ) AS rn
                FROM AtencionesEstanciaHospitalaria e WITH (NOLOCK)
            ) y
            WHERE rn = 1
        ) est ON est.IdAtencion = a.IdCuentaAtencion AND est.IdServicio = s.IdServicio
        WHERE s.IdTipoServicio = 3
          AND (@ServicioId IS NULL OR c.IdServicioPropietario = @ServicioId)
    ) x
    WHERE rn = 1
    ORDER BY Codigo;
END
GO

-- 4. Guardar registro de Kardex de Enfermeria
IF OBJECT_ID(N'dbo.usp_GuardarKardexEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_GuardarKardexEnfermeria;
GO

CREATE PROCEDURE dbo.usp_GuardarKardexEnfermeria
    @IdCuenta INT,
    @IdServicio INT = NULL,
    @Fecha DATE,
    @Turno VARCHAR(1),
    @Categoria VARCHAR(12),
    @Detalle NVARCHAR(2000) = NULL,
    @Medicamento NVARCHAR(200) = NULL,
    @Dosis NVARCHAR(100) = NULL,
    @Via NVARCHAR(100) = NULL,
    @Frecuencia NVARCHAR(100) = NULL,
    @HoraProgramada VARCHAR(5) = NULL,
    @Estado VARCHAR(20) = NULL,
    @Observacion NVARCHAR(1000) = NULL,
    @IdEmpleado INT = NULL,
    @Responsable NVARCHAR(120)
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.KardexEnfermeria (
        IdCuenta, IdServicio, Fecha, Turno, Categoria, Detalle,
        Medicamento, Dosis, Via, Frecuencia, HoraProgramada, Estado,
        Observacion, IdEmpleado, Responsable, FechaHora
    )
    OUTPUT INSERTED.IdKardex AS IdKardex
    VALUES (
        @IdCuenta, @IdServicio, @Fecha, @Turno, @Categoria, @Detalle,
        @Medicamento, @Dosis, @Via, @Frecuencia, CONVERT(TIME(0), @HoraProgramada), @Estado,
        @Observacion, @IdEmpleado, @Responsable,
        CONVERT(DATETIME2(0), DATEADD(HOUR, -5, GETUTCDATE()))
    );
END
GO

-- 5. Obtener registros de Kardex de Enfermeria
IF OBJECT_ID(N'dbo.usp_ObtenerKardexEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerKardexEnfermeria;
GO

CREATE PROCEDURE dbo.usp_ObtenerKardexEnfermeria
    @IdCuenta INT,
    @Fecha DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        IdKardex, IdCuenta, IdServicio, Fecha,
        Turno, Categoria, Detalle, Medicamento, Dosis, Via,
        Frecuencia,
        CONVERT(VARCHAR(5), HoraProgramada, 108) AS HoraProgramada,
        Estado, Observacion, IdEmpleado, Responsable,
        CONVERT(VARCHAR(19), FechaHora, 126) AS FechaHora
    FROM dbo.KardexEnfermeria
    WHERE IdCuenta = @IdCuenta
      AND (@Fecha IS NULL OR Fecha = @Fecha)
    ORDER BY FechaHora ASC, IdKardex ASC;
END
GO
