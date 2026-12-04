-- =============================================================================
-- Respaldo consolidado de Procedimientos Almacenados del Modulo de Enfermeria
-- Base de datos: GALENHOS2 / sigh (SQL Server)
-- Ejecutar manualmente en SSMS (F5) despues de un reinicio/restauracion de la BD.
-- Total de SPs respaldados: 20
-- =============================================================================

-- 1. dbo.usp_BuscarCatalogoNanda
IF OBJECT_ID(N'dbo.usp_BuscarCatalogoNanda', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_BuscarCatalogoNanda;
GO

CREATE PROCEDURE dbo.usp_BuscarCatalogoNanda
    @Buscar NVARCHAR(100) = ''
AS
BEGIN
    SET NOCOUNT ON;

    SELECT TOP (100)
        n.IdNANDA,
        n.Codigo AS CodigoNANDA,
        n.Dominio,
        n.Clase,
        n.Diagnostico,
        n.Definicion
    FROM dbo.Catalogo_NANDA AS n
    WHERE n.EsActivo = 1
      AND (
            @Buscar = ''
            OR n.Codigo LIKE '%' + @Buscar + '%'
            OR n.Diagnostico LIKE '%' + @Buscar + '%'
            OR n.Dominio LIKE '%' + @Buscar + '%'
            OR n.Clase LIKE '%' + @Buscar + '%'
      )
    ORDER BY n.Codigo;
END
GO

-- 2. dbo.usp_EliminarBalanceHidrico
IF OBJECT_ID(N'dbo.usp_EliminarBalanceHidrico', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_EliminarBalanceHidrico;
GO

CREATE PROCEDURE dbo.usp_EliminarBalanceHidrico
	@IdBalance INT
AS
BEGIN
 SET NOCOUNT ON;
 DELETE FROM dbo.BalanceHidrico
 WHERE IdBalance = @IdBalance;
END
GO

-- 3. dbo.usp_EliminarNotaEnfermeria
IF OBJECT_ID(N'dbo.usp_EliminarNotaEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_EliminarNotaEnfermeria;
GO

CREATE PROCEDURE dbo.usp_EliminarNotaEnfermeria
    @IdNotaEnfermeria INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.NotaEnfermeriaSignosVitales WHERE IdNotaEnfermeria = @IdNotaEnfermeria;
    DELETE FROM dbo.NotaEnfermeriaPlanServicio WHERE IdNotaEnfermeria = @IdNotaEnfermeria;
    DELETE FROM dbo.NotaEnfermeriaDiagnostico WHERE IdNotaEnfermeria = @IdNotaEnfermeria;
    DELETE FROM dbo.NotaEnfermeria WHERE IdNotaEnfermeria = @IdNotaEnfermeria;
END
GO

-- 4. dbo.usp_GuardarBalanceHidrico
IF OBJECT_ID(N'dbo.usp_GuardarBalanceHidrico', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_GuardarBalanceHidrico;
GO

CREATE PROCEDURE dbo.usp_GuardarBalanceHidrico
    @IdNota INT = NULL,
    @IdCuenta INT = NULL,
    @IdServicio INT = NULL,
    @Fecha DATE = NULL,
    @Turno VARCHAR(10) = NULL,
    @Tipo VARCHAR(10) = NULL,
    @Concepto VARCHAR(50) = NULL,
    @Cantidad DECIMAL(8,2) = NULL,
    @IdEmpleado INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @Fecha IS NULL
        THROW 51000, 'La fecha es obligatoria.', 1;
    IF @Turno IS NULL OR @Turno NOT IN ('M', 'T', 'N')
        THROW 51001, 'El turno debe ser M, T o N.', 1;
    IF @Tipo IS NULL OR @Tipo NOT IN ('ingreso', 'egreso')
        THROW 51002, 'El tipo debe ser ingreso o egreso.', 1;
    IF @Concepto IS NULL OR LTRIM(RTRIM(@Concepto)) = ''
        THROW 51003, 'El concepto es obligatorio.', 1;
    IF @Cantidad IS NULL OR @Cantidad < 0
        THROW 51004, 'La cantidad debe ser mayor o igual a 0.', 1;

    IF @IdNota IS NOT NULL
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.NotaEnfermeria WHERE IdNotaEnfermeria = @IdNota)
            THROW 51005, 'La nota de enfermería no existe.', 1;

        SELECT
            @IdCuenta = COALESCE(n.IdCuenta, @IdCuenta),
            @IdServicio = COALESCE(n.IdServicio, @IdServicio)
        FROM dbo.NotaEnfermeria n
        WHERE n.IdNotaEnfermeria = @IdNota;
    END

    IF @IdCuenta IS NULL
        THROW 51006, 'La cuenta de atención es obligatoria.', 1;

    DECLARE @IdExistente INT = NULL;

    SELECT TOP (1) @IdExistente = IdBalance
    FROM dbo.BalanceHidrico
    WHERE IdCuenta = @IdCuenta
      AND Fecha = @Fecha
      AND Turno = @Turno
      AND Tipo = @Tipo
      AND Concepto = @Concepto
      AND (
          (@IdNota IS NOT NULL AND IdNota = @IdNota)
          OR (@IdNota IS NOT NULL AND IdNota IS NULL)
          OR (@IdNota IS NULL AND IdNota IS NULL)
      )
    ORDER BY CASE WHEN IdNota IS NOT NULL THEN 1 ELSE 2 END, IdBalance DESC;

    IF @IdExistente IS NOT NULL
    BEGIN
        UPDATE dbo.BalanceHidrico
        SET Cantidad = @Cantidad,
            IdEmpleado = COALESCE(@IdEmpleado, IdEmpleado),
            IdServicio = COALESCE(@IdServicio, IdServicio),
            IdNota = COALESCE(@IdNota, IdNota),
            FechaHora = GETDATE()
        OUTPUT INSERTED.IdBalance
        WHERE IdBalance = @IdExistente;
    END
    ELSE
    BEGIN
        INSERT INTO dbo.BalanceHidrico
            (IdCuenta, IdServicio, Fecha, Turno, Tipo,
             Concepto, Cantidad, IdEmpleado, FechaHora, IdNota)
        OUTPUT INSERTED.IdBalance
        VALUES
            (@IdCuenta, @IdServicio, @Fecha, @Turno, @Tipo,
             @Concepto, @Cantidad, @IdEmpleado, GETDATE(), @IdNota);
    END
END
GO

-- 5. dbo.usp_GuardarDiagnosticoNandaNota
IF OBJECT_ID(N'dbo.usp_GuardarDiagnosticoNandaNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_GuardarDiagnosticoNandaNota;
GO

CREATE PROCEDURE dbo.usp_GuardarDiagnosticoNandaNota
    @IdNotaEnfermeria INT,
    @IdNANDA INT
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.NotaEnfermeriaDiagnostico
        WHERE IdNotaEnfermeria = @IdNotaEnfermeria
          AND IdNANDA = @IdNANDA
    )
    BEGIN
        INSERT INTO dbo.NotaEnfermeriaDiagnostico (IdNotaEnfermeria, IdNANDA)
        VALUES (@IdNotaEnfermeria, @IdNANDA);
    END
END
GO

-- 6. dbo.usp_GuardarKardexEnfermeria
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

-- 7. dbo.usp_GuardarNotaEnfermeria
IF OBJECT_ID(N'dbo.usp_GuardarNotaEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_GuardarNotaEnfermeria;
GO

CREATE PROCEDURE dbo.usp_GuardarNotaEnfermeria
    @idNota INT = NULL,
    @idCuenta INT = NULL,
    @idPaciente INT,
    @idEmpleado INT = NULL,
    @turno VARCHAR(10),
    @idServicio INT = NULL,
    @fechaInicio DATETIME,
    @fechaFin DATETIME = NULL,
    @subjetivo NVARCHAR(MAX),
    @objetivo NVARCHAR(MAX),
    @analisis NVARCHAR(MAX),
    @plan NVARCHAR(MAX),
    @wongBakerScore TINYINT = NULL,
    @intervencion NVARCHAR(MAX),
    @evaluacion NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;

    IF @idNota IS NOT NULL
    BEGIN
        UPDATE dbo.NotaEnfermeria
        SET IdCuenta = @idCuenta,
            IdPaciente = @idPaciente,
            Fecha_Hora_Fin = @fechaFin,
            Subjetivo = @subjetivo,
            Objetivo = @objetivo,
            Analisis = @analisis,
            Plan_ = @plan,
            WongBakerScore = @wongBakerScore,
            Intervencion = @intervencion,
            Evaluacion = @evaluacion
        OUTPUT INSERTED.IdNotaEnfermeria AS IdNotaEnfermeria,
               INSERTED.IdServicio AS IdServicio,
               INSERTED.Fecha_Hora_Inicio AS FechaHoraInicio,
               INSERTED.Fecha_Hora_Fin AS FechaHoraFin
        WHERE IdNotaEnfermeria = @idNota
          AND IdEmpleado = @idEmpleado
          AND Fecha_Hora_Fin IS NULL;
    END
    ELSE
    BEGIN
        DECLARE @servicioNota INT = NULL;

        IF @idCuenta IS NOT NULL
        BEGIN
            SELECT TOP (1) @servicioNota = eh.IdServicio
            FROM dbo.AtencionesEstanciaHospitalaria AS eh
            INNER JOIN dbo.Atenciones AS a
                ON a.IdAtencion = eh.IdAtencion
            WHERE a.IdCuentaAtencion = @idCuenta
              AND eh.FechaDesocupacion IS NULL
            ORDER BY eh.Secuencia DESC;
        END

        IF @servicioNota IS NULL SET @servicioNota = @idServicio;

        INSERT INTO dbo.NotaEnfermeria (
            IdCuenta, IdPaciente, IdEmpleado, Turno, IdServicio,
            Fecha_Hora_Inicio, Fecha_Hora_Fin, Subjetivo, Objetivo,
            Analisis, Plan_, WongBakerScore, Intervencion, Evaluacion
        )
        OUTPUT INSERTED.IdNotaEnfermeria AS IdNotaEnfermeria,
               INSERTED.IdServicio AS IdServicio,
               INSERTED.Fecha_Hora_Inicio AS FechaHoraInicio,
               INSERTED.Fecha_Hora_Fin AS FechaHoraFin
        VALUES (
            @idCuenta, @idPaciente, @idEmpleado, @turno, @servicioNota,
            @fechaInicio, @fechaFin, @subjetivo, @objetivo,
            @analisis, @plan, @wongBakerScore, @intervencion, @evaluacion
        );
    END
END
GO

-- 8. dbo.usp_GuardarSignosVitales
IF OBJECT_ID(N'dbo.usp_GuardarSignosVitales', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_GuardarSignosVitales;
GO

CREATE PROCEDURE dbo.usp_GuardarSignosVitales
        @idNotaVital INT,
        @idCuentaVital INT = NULL,
        @fechaVital DATETIME,
        @idEmpleadoVital INT = NULL,
        @peso DECIMAL(5,2) = NULL,
        @talla DECIMAL(5,2) = NULL,
        @pCefalico DECIMAL(5,2) = NULL,
        @pAbdominal DECIMAL(5,2) = NULL,
        @hemoglucotest DECIMAL(5,2) = NULL,
        @presionArterial VARCHAR(10) = NULL,
        @frecuenciaCardiaca INT = NULL,
        @frecuenciaRespiratoria INT = NULL,
        @temperatura DECIMAL(4,2) = NULL,
        @saturacion INT = NULL
    AS
    BEGIN
        SET NOCOUNT ON;
        INSERT INTO dbo.NotaEnfermeriaSignosVitales (
            IdNotaEnfermeria, IdCuentaatencion, Fecha_Hora,
            IdEmpleado, Peso, Talla, P_Cefalico, P_Abdominal, Hemoglucotest,
            Presion_Arterial, Frec_Cardiaca, Frec_Respiratoria,
            Temperatura, Saturacion
        )
        VALUES (
            @idNotaVital, @idCuentaVital, @fechaVital,
            @idEmpleadoVital, @peso, @talla, @pCefalico, @pAbdominal, @hemoglucotest,
            @presionArterial, @frecuenciaCardiaca, @frecuenciaRespiratoria,
            @temperatura, @saturacion
        );
    END
GO

-- 9. dbo.usp_InsertarPlanServicioNota
IF OBJECT_ID(N'dbo.usp_InsertarPlanServicioNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_InsertarPlanServicioNota;
GO

CREATE PROCEDURE dbo.usp_InsertarPlanServicioNota
    @IdNotaEnfermeria INT,
    @IdProducto INT,
    @IdOrden INT = NULL,
    @Cantidad INT = 1,
    @CodigoCIE10 VARCHAR(10) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.NotaEnfermeriaPlanServicio (
        IdNotaEnfermeria, IdProducto, CodigoServicio, NombreServicio,
        IdOrden, Cantidad, CodigoCIE10
    )
    SELECT
        @IdNotaEnfermeria,
        servicio.IdProducto,
        servicio.Codigo,
        servicio.Nombre,
        @IdOrden,
        @Cantidad,
        @CodigoCIE10
    FROM dbo.FactCatalogoServicios AS servicio
    WHERE servicio.IdProducto = @IdProducto
      AND servicio.idEstado = 1;

    SELECT @@ROWCOUNT AS FilasInsertadas;
END
GO

-- 10. dbo.usp_LimpiarDiagnosticosNandaNota
IF OBJECT_ID(N'dbo.usp_LimpiarDiagnosticosNandaNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_LimpiarDiagnosticosNandaNota;
GO

CREATE PROCEDURE dbo.usp_LimpiarDiagnosticosNandaNota
    @IdNotaEnfermeria INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.NotaEnfermeriaDiagnostico
    WHERE IdNotaEnfermeria = @IdNotaEnfermeria;
END
GO

-- 11. dbo.usp_LimpiarPlanServiciosNota
IF OBJECT_ID(N'dbo.usp_LimpiarPlanServiciosNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_LimpiarPlanServiciosNota;
GO

CREATE PROCEDURE dbo.usp_LimpiarPlanServiciosNota
    @IdNotaEnfermeria INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.NotaEnfermeriaPlanServicio
    WHERE IdNotaEnfermeria = @IdNotaEnfermeria;
END
GO

-- 12. dbo.usp_ObtenerBalanceHidrico
IF OBJECT_ID(N'dbo.usp_ObtenerBalanceHidrico', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerBalanceHidrico;
GO

CREATE PROCEDURE dbo.usp_ObtenerBalanceHidrico
	@IdCuenta INT,
	@Fecha DATE = NULL
AS
BEGIN
 SET NOCOUNT ON;
 SELECT IdBalance, IdCuenta, IdServicio, Fecha, Turno, Tipo, 
    Concepto, Cantidad, IdEmpleado, FechaHora
	FROM dbo.BalanceHidrico
	WHERE IdCuenta = @IdCuenta
		AND (@Fecha IS Null OR Fecha = @Fecha)
	ORDER BY FechaHora ASC;
END
GO

-- 13. dbo.usp_ObtenerDiagnosticosPorCuenta
IF OBJECT_ID(N'dbo.usp_ObtenerDiagnosticosPorCuenta', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerDiagnosticosPorCuenta;
GO

CREATE PROCEDURE dbo.usp_ObtenerDiagnosticosPorCuenta
    @IdCuentaAtencion INT,
    @IdAtencionDiagnostico INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT CodigoCIE10, IdDiagnostico, IdAtencionDiagnostico, Descripcion, Codigo
    FROM (
        SELECT
            d.CodigoCIE10,
            atd.IdDiagnostico,
            atd.IdAtencionDiagnostico,
            d.Descripcion,
            s.Codigo,
            ROW_NUMBER() OVER (
                PARTITION BY d.CodigoCIE10, atd.IdDiagnostico
                ORDER BY
                    CASE s.Codigo
                        WHEN 'D' THEN 1
                        WHEN 'R' THEN 2
                        WHEN 'P' THEN 3
                        ELSE 4
                    END,
                    atd.IdAtencionDiagnostico
            ) AS rn
        FROM dbo.Atenciones a
        INNER JOIN dbo.AtencionesDiagnosticos atd
            ON atd.IdAtencion = a.IdAtencion
        INNER JOIN dbo.Diagnosticos d
            ON d.IdDiagnostico = atd.IdDiagnostico
        INNER JOIN dbo.SubclasificacionDiagnosticos s
            ON s.IdSubclasificacionDx = atd.IdSubclasificacionDx
        WHERE a.IdCuentaAtencion = @IdCuentaAtencion
          AND (@IdAtencionDiagnostico IS NULL OR atd.IdAtencionDiagnostico = @IdAtencionDiagnostico)
    ) x
    WHERE rn = 1
    ORDER BY
        CASE Codigo WHEN 'D' THEN 1 WHEN 'R' THEN 2 WHEN 'P' THEN 3 ELSE 4 END,
        IdAtencionDiagnostico;
END
GO

-- 14. dbo.usp_ObtenerHistorialSignosVitales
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
        sv.Fecha_Hora,
        sv.Peso,
        sv.Talla,
        sv.P_Cefalico,
        sv.P_Abdominal,
        sv.Hemoglucotest,
        sv.Presion_Arterial,
        sv.Frec_Cardiaca,
        sv.Frec_Respiratoria,
        sv.Temperatura,
        sv.Saturacion,
        sv.IdEmpleado,
        NULLIF(UPPER(LTRIM(RTRIM(
            ISNULL(empleado.ApellidoPaterno, '') + ' ' +
            ISNULL(empleado.ApellidoMaterno, '') + ' ' +
            ISNULL(empleado.Nombres, '')
        ))), '') AS NombreEmpleado,
        COUNT(*) OVER() AS TotalCount
    FROM dbo.NotaEnfermeriaSignosVitales AS sv
    LEFT JOIN dbo.Empleados AS empleado
        ON empleado.IdEmpleado = sv.IdEmpleado
    WHERE (@IdNotaEnfermeria IS NULL OR sv.IdNotaEnfermeria = @IdNotaEnfermeria)
      AND (@IdCuenta IS NULL OR sv.IdCuentaatencion = @IdCuenta)
    ORDER BY sv.Fecha_Hora DESC, sv.IdSignoVital DESC
    OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
END
GO

-- 15. dbo.usp_ObtenerKardexEnfermeria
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

-- 16. dbo.usp_ObtenerNotasEnfermeria
IF OBJECT_ID(N'dbo.usp_ObtenerNotasEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerNotasEnfermeria;
GO

CREATE PROCEDURE dbo.usp_ObtenerNotasEnfermeria
    @IdPaciente INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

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
        nanda.Codigo AS PlanCodigoNANDA,
        nanda.Diagnostico AS PlanDiagnosticoNANDA,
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

-- 17. dbo.usp_ObtenerPacientesPorServicio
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
            est.FechaAsignacion,
            est.IdEstanciaHospitalaria,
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
            SELECT IdAtencion, IdServicio, FechaOcupacion, HoraOcupacion, FechaAsignacion, IdEstanciaHospitalaria
            FROM (
                SELECT
                    e.IdAtencion,
                    e.IdServicio,
                    e.FechaOcupacion,
                    e.HoraOcupacion,
                    e.FechaAsignacion,
                    e.IdEstanciaHospitalaria,
                    ROW_NUMBER() OVER (
                        PARTITION BY e.IdAtencion, e.IdServicio
                        ORDER BY e.Secuencia DESC, e.IdEstanciaHospitalaria DESC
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

-- 18. dbo.usp_ObtenerPlanServiciosNota
IF OBJECT_ID(N'dbo.usp_ObtenerPlanServiciosNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerPlanServiciosNota;
GO

CREATE PROCEDURE dbo.usp_ObtenerPlanServiciosNota
    @IdNotaEnfermeria INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        servicioPlan.IdProducto,
        servicioPlan.CodigoServicio,
        servicioPlan.NombreServicio,
        COALESCE(despachoPlan.Cantidad, servicioPlan.Cantidad) AS Cantidad,
        atencionDiagnostico.IdAtencionDiagnostico,
        COALESCE(
            diagnosticoDirecto.CodigoCIE10,
            servicioPlan.CodigoCIE10
        ) AS CodigoCIE10,
        servicioPlan.IdOrden,
        orden.IdEstadoFacturacion
    FROM dbo.NotaEnfermeriaPlanServicio AS servicioPlan
    LEFT JOIN dbo.FactOrdenServicio AS orden
        ON orden.IdOrden = servicioPlan.IdOrden
    LEFT JOIN dbo.FacturacionServicioDespacho AS despachoPlan
        ON despachoPlan.idOrden = servicioPlan.IdOrden
       AND despachoPlan.IdProducto = servicioPlan.IdProducto
    LEFT JOIN dbo.Diagnosticos AS diagnosticoDirecto
        ON diagnosticoDirecto.IdDiagnostico = despachoPlan.idDiagnostico
    LEFT JOIN dbo.Atenciones AS atencionOrden
        ON atencionOrden.IdCuentaAtencion = orden.IdCuentaAtencion
    OUTER APPLY (
        SELECT TOP (1) ad.IdAtencionDiagnostico
        FROM dbo.AtencionesDiagnosticos AS ad
        WHERE ad.IdAtencion = atencionOrden.IdAtencion
          AND ad.IdDiagnostico = despachoPlan.idDiagnostico
        ORDER BY ad.IdAtencionDiagnostico
    ) AS atencionDiagnostico
    WHERE servicioPlan.IdNotaEnfermeria = @IdNotaEnfermeria;
END
GO

-- 19. dbo.usp_ObtenerUltimoSignoVitalNota
IF OBJECT_ID(N'dbo.usp_ObtenerUltimoSignoVitalNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerUltimoSignoVitalNota;
GO

CREATE PROCEDURE dbo.usp_ObtenerUltimoSignoVitalNota
        @IdNotaEnfermeria INT
    AS
    BEGIN
        SET NOCOUNT ON;
        SELECT TOP (1)
            Peso, Talla, P_Cefalico, P_Abdominal, Hemoglucotest,
            Presion_Arterial, Frec_Cardiaca, Frec_Respiratoria,
            Temperatura, Saturacion
        FROM dbo.NotaEnfermeriaSignosVitales WITH (UPDLOCK, HOLDLOCK)
        WHERE IdNotaEnfermeria = @IdNotaEnfermeria
        ORDER BY Fecha_Hora DESC, IdSignoVital DESC;
    END
GO

-- 20. dbo.usp_VincularBalanceHidricoNota
IF OBJECT_ID(N'dbo.usp_VincularBalanceHidricoNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_VincularBalanceHidricoNota;
GO

CREATE PROCEDURE dbo.usp_VincularBalanceHidricoNota
    @IdNota INT,
    @IdCuenta INT,
    @Fecha DATE
AS
BEGIN
    SET NOCOUNT ON;
    IF OBJECT_ID(N'dbo.BalanceHidrico', N'U') IS NOT NULL
    BEGIN
        UPDATE dbo.BalanceHidrico
        SET IdNota = @IdNota
        WHERE IdCuenta = @IdCuenta
          AND Fecha = @Fecha
          AND IdNota IS NULL;
    END
END
GO
