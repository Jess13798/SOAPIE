-- =============================================================================
-- Respaldo consolidado de Procedimientos Almacenados del Modulo de Enfermeria
-- Base de datos: GALENHOS2 / sigh (SQL Server)
-- Ejecutar manualmente en SSMS (F5) despues de un reinicio/restauracion de la BD.
-- Total de SPs respaldados: 21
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
    @IdBalanceDetalle INT
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM dbo.BalanceHidricoDetalle
    WHERE IdBalanceDetalle = @IdBalanceDetalle;
END
GO

-- 3. dbo.usp_EliminarNotaEnfermeria
IF OBJECT_ID(N'dbo.usp_EliminarNotaEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_EliminarNotaEnfermeria;
GO

CREATE PROCEDURE dbo.usp_EliminarNotaEnfermeria
    @IdNotaDetalle INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @IdNotaEnfermeria INT = NULL;
    SELECT @IdNotaEnfermeria = IdNotaEnfermeria
    FROM dbo.NotaEnfermeriaDetalle
    WHERE IdNotaDetalle = @IdNotaDetalle;

    DELETE FROM dbo.NotaEnfermeriaSignosVitales WHERE IdNotaDetalle = @IdNotaDetalle;
    DELETE FROM dbo.NotaEnfermeriaPlanServicio WHERE IdNotaDetalle = @IdNotaDetalle;
    DELETE FROM dbo.NotaEnfermeriaDiagnostico WHERE IdNotaDetalle = @IdNotaDetalle;
    DELETE FROM dbo.NotaEnfermeriaDetalle WHERE IdNotaDetalle = @IdNotaDetalle;

    IF @IdNotaEnfermeria IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM dbo.NotaEnfermeriaDetalle WHERE IdNotaEnfermeria = @IdNotaEnfermeria)
       AND NOT EXISTS (SELECT 1 FROM dbo.BalanceHidrico WHERE IdNota = @IdNotaEnfermeria)
       AND NOT EXISTS (SELECT 1 FROM dbo.KardexEnfermeria WHERE IdNota = @IdNotaEnfermeria)
    BEGIN
        DELETE FROM dbo.NotaEnfermeria WHERE IdNotaEnfermeria = @IdNotaEnfermeria;
    END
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

    DECLARE @IdBalance INT = NULL;
    DECLARE @IdBalanceDetalle INT = NULL;

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @IdBalance = IdBalance
        FROM dbo.BalanceHidrico WITH (UPDLOCK, HOLDLOCK)
        WHERE IdCuenta = @IdCuenta
          AND Fecha = @Fecha;

        IF @IdBalance IS NULL
        BEGIN
            INSERT INTO dbo.BalanceHidrico
                (IdNota, IdCuenta, IdServicio, Fecha, FechaCreacion)
            VALUES
                (@IdNota, @IdCuenta, @IdServicio, @Fecha, GETDATE());

            SET @IdBalance = SCOPE_IDENTITY();
        END
        ELSE
        BEGIN
            UPDATE dbo.BalanceHidrico
            SET IdNota = COALESCE(IdNota, @IdNota),
                IdServicio = COALESCE(@IdServicio, IdServicio)
            WHERE IdBalance = @IdBalance;
        END

        SELECT TOP (1) @IdBalanceDetalle = IdBalanceDetalle
        FROM dbo.BalanceHidricoDetalle
        WHERE IdBalance = @IdBalance
          AND Turno = @Turno
          AND Tipo = @Tipo
          AND Concepto = @Concepto
        ORDER BY IdBalanceDetalle DESC;

        IF @IdBalanceDetalle IS NOT NULL
        BEGIN
            UPDATE dbo.BalanceHidricoDetalle
            SET Cantidad = @Cantidad,
                IdEmpleado = COALESCE(@IdEmpleado, IdEmpleado),
                FechaHora = GETDATE()
            WHERE IdBalanceDetalle = @IdBalanceDetalle;
        END
        ELSE
        BEGIN
            INSERT INTO dbo.BalanceHidricoDetalle
                (IdBalance, Turno, Tipo, Concepto, Cantidad, IdEmpleado, FechaHora)
            VALUES
                (@IdBalance, @Turno, @Tipo, @Concepto, @Cantidad, @IdEmpleado, GETDATE());

            SET @IdBalanceDetalle = SCOPE_IDENTITY();
        END

        COMMIT TRANSACTION;

        SELECT
            @IdBalance AS IdBalance,
            @IdBalanceDetalle AS IdBalanceDetalle;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- 5. dbo.usp_GuardarDiagnosticoNandaNota
IF OBJECT_ID(N'dbo.usp_GuardarDiagnosticoNandaNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_GuardarDiagnosticoNandaNota;
GO

CREATE PROCEDURE dbo.usp_GuardarDiagnosticoNandaNota
    @IdNotaDetalle INT,
    @IdNANDA INT
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.NotaEnfermeriaDiagnostico
        WHERE IdNotaDetalle = @IdNotaDetalle
          AND IdNANDA = @IdNANDA
    )
    BEGIN
        INSERT INTO dbo.NotaEnfermeriaDiagnostico (IdNotaDetalle, IdNANDA)
        VALUES (@IdNotaDetalle, @IdNANDA);
    END
END
GO

-- 6. dbo.usp_GuardarKardexEnfermeria
IF OBJECT_ID(N'dbo.usp_GuardarKardexEnfermeria', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_GuardarKardexEnfermeria;
GO

CREATE PROCEDURE dbo.usp_GuardarKardexEnfermeria
    @IdNota INT = NULL,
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
    @IdEmpleado INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @IdKardex INT = NULL;
    DECLARE @IdDetalle INT = NULL;
    DECLARE @Ahora DATETIME2(0) = CONVERT(DATETIME2(0), DATEADD(HOUR, -5, GETUTCDATE()));

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @IdKardex = IdKardex
        FROM dbo.KardexEnfermeria WITH (UPDLOCK, HOLDLOCK)
        WHERE IdCuenta = @IdCuenta
          AND Fecha = @Fecha;

        IF @IdKardex IS NULL
        BEGIN
            INSERT INTO dbo.KardexEnfermeria
                (IdNota, IdCuenta, IdServicio, Fecha, FechaCreacion)
            VALUES
                (@IdNota, @IdCuenta, @IdServicio, @Fecha, @Ahora);

            SET @IdKardex = SCOPE_IDENTITY();
        END
        ELSE
        BEGIN
            UPDATE dbo.KardexEnfermeria
            SET IdNota = COALESCE(IdNota, @IdNota),
                IdServicio = COALESCE(@IdServicio, IdServicio)
            WHERE IdKardex = @IdKardex;
        END

        IF @Categoria = 'CUIDADO'
        BEGIN
            INSERT INTO dbo.KardexCuidado (
                IdKardex, Turno, Detalle, Observacion, IdEmpleado, FechaHora
            )
            VALUES (
                @IdKardex, @Turno, @Detalle, @Observacion, @IdEmpleado, @Ahora
            );
            SET @IdDetalle = SCOPE_IDENTITY();
        END
        ELSE IF @Categoria = 'MEDICAMENTO'
        BEGIN
            INSERT INTO dbo.KardexMedicamento (
                IdKardex, Turno, Medicamento, Dosis, Via, Frecuencia,
                HoraProgramada, Estado, Observacion, IdEmpleado, FechaHora
            )
            VALUES (
                @IdKardex, @Turno, @Medicamento, @Dosis, @Via, @Frecuencia,
                CONVERT(TIME(0), @HoraProgramada), @Estado, @Observacion, @IdEmpleado, @Ahora
            );
            SET @IdDetalle = SCOPE_IDENTITY();
        END
        ELSE
        BEGIN
            THROW 51010, 'La categoría debe ser CUIDADO o MEDICAMENTO.', 1;
        END

        COMMIT TRANSACTION;

        SELECT
            @IdKardex AS IdKardex,
            @IdDetalle AS IdDetalle;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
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
    @wongBakerInicio TINYINT = NULL,
    @intervencion NVARCHAR(MAX),
    @evaluacion NVARCHAR(MAX),
    @wongBakerEvaluacion TINYINT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @idNota IS NOT NULL
    BEGIN
        UPDATE d
        SET d.Fecha_Hora_Fin = @fechaFin,
            d.Subjetivo = @subjetivo,
            d.Objetivo = @objetivo,
            d.Analisis = @analisis,
            d.Plan_ = @plan,
            d.WongBakerInicio = @wongBakerInicio,
            d.Intervencion = @intervencion,
            d.Evaluacion = @evaluacion,
            d.WongBakerEvaluacion = @wongBakerEvaluacion
        OUTPUT INSERTED.IdNotaDetalle AS IdNotaDetalle,
               INSERTED.IdNotaEnfermeria AS IdNotaEnfermeria,
               n.IdServicio AS IdServicio,
               INSERTED.Fecha_Hora_Inicio AS FechaHoraInicio,
               INSERTED.Fecha_Hora_Fin AS FechaHoraFin
        FROM dbo.NotaEnfermeriaDetalle AS d
        INNER JOIN dbo.NotaEnfermeria AS n
            ON n.IdNotaEnfermeria = d.IdNotaEnfermeria
        WHERE d.IdNotaDetalle = @idNota
          AND d.IdEmpleado = @idEmpleado
          AND d.Fecha_Hora_Fin IS NULL;
    END
    ELSE
    BEGIN
        DECLARE @servicioNota INT = NULL;
        DECLARE @idCabecera INT = NULL;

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

        -- Obtener o crear la cabecera única de la hoja para (IdCuenta, IdServicio)
        IF @idCuenta IS NOT NULL AND @servicioNota IS NOT NULL
        BEGIN
            SELECT TOP (1) @idCabecera = IdNotaEnfermeria
            FROM dbo.NotaEnfermeria WITH (UPDLOCK, HOLDLOCK)
            WHERE IdCuenta = @idCuenta
              AND IdServicio = @servicioNota;
        END
        ELSE IF @idCuenta IS NOT NULL
        BEGIN
            SELECT TOP (1) @idCabecera = IdNotaEnfermeria
            FROM dbo.NotaEnfermeria WITH (UPDLOCK, HOLDLOCK)
            WHERE IdCuenta = @idCuenta
              AND IdServicio IS NULL;
        END

        IF @idCabecera IS NULL
        BEGIN
            INSERT INTO dbo.NotaEnfermeria (IdServicio, IdCuenta, IdPaciente, FechaCreacion)
            VALUES (@servicioNota, @idCuenta, @idPaciente, GETDATE());

            SET @idCabecera = SCOPE_IDENTITY();
        END

        INSERT INTO dbo.NotaEnfermeriaDetalle (
            IdNotaEnfermeria, IdEmpleado, Turno,
            Fecha_Hora_Inicio, Fecha_Hora_Fin, Subjetivo, Objetivo,
            Analisis, Plan_, WongBakerInicio, Intervencion, Evaluacion, WongBakerEvaluacion
        )
        OUTPUT INSERTED.IdNotaDetalle AS IdNotaDetalle,
               INSERTED.IdNotaEnfermeria AS IdNotaEnfermeria,
               @servicioNota AS IdServicio,
               INSERTED.Fecha_Hora_Inicio AS FechaHoraInicio,
               INSERTED.Fecha_Hora_Fin AS FechaHoraFin
        VALUES (
            @idCabecera, @idEmpleado, @turno,
            @fechaInicio, @fechaFin, @subjetivo, @objetivo,
            @analisis, @plan, @wongBakerInicio, @intervencion, @evaluacion, @wongBakerEvaluacion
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
        IdNotaDetalle, IdCuentaatencion, Fecha_Hora,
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
    @IdNotaDetalle INT,
    @IdProducto INT,
    @IdOrden INT = NULL,
    @Cantidad INT = 1,
    @CodigoCIE10 VARCHAR(10) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.NotaEnfermeriaPlanServicio (
        IdNotaDetalle, IdProducto, CodigoServicio, NombreServicio,
        IdOrden, Cantidad, CodigoCIE10
    )
    SELECT
        @IdNotaDetalle,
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
    @IdNotaDetalle INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.NotaEnfermeriaDiagnostico
    WHERE IdNotaDetalle = @IdNotaDetalle;
END
GO

-- 11. dbo.usp_LimpiarPlanServiciosNota
IF OBJECT_ID(N'dbo.usp_LimpiarPlanServiciosNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_LimpiarPlanServiciosNota;
GO

CREATE PROCEDURE dbo.usp_LimpiarPlanServiciosNota
    @IdNotaDetalle INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.NotaEnfermeriaPlanServicio
    WHERE IdNotaDetalle = @IdNotaDetalle;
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

    SELECT
        cab.IdBalance,
        det.IdBalanceDetalle,
        cab.IdNota,
        cab.IdCuenta,
        cab.IdServicio,
        cab.Fecha,
        det.Turno,
        det.Tipo,
        det.Concepto,
        det.Cantidad,
        det.IdEmpleado,
        det.FechaHora
    FROM dbo.BalanceHidrico AS cab
    INNER JOIN dbo.BalanceHidricoDetalle AS det
        ON det.IdBalance = cab.IdBalance
    WHERE cab.IdCuenta = @IdCuenta
      AND (@Fecha IS NULL OR cab.Fecha = @Fecha)
    ORDER BY cab.Fecha ASC, det.FechaHora ASC, det.IdBalanceDetalle ASC;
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
    @IdNotaDetalle INT = NULL,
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
    WHERE (@IdNotaDetalle IS NULL OR sv.IdNotaDetalle = @IdNotaDetalle)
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
        IdKardex,
        IdDetalle,
        IdNota,
        IdCuenta,
        IdServicio,
        Fecha,
        Turno,
        Categoria,
        Detalle,
        Medicamento,
        Dosis,
        Via,
        Frecuencia,
        HoraProgramada,
        Estado,
        Observacion,
        IdEmpleado,
        Responsable,
        CONVERT(VARCHAR(19), FechaHora, 126) AS FechaHora
    FROM (
        SELECT
            cab.IdKardex,
            c.IdKardexCuidado AS IdDetalle,
            cab.IdNota,
            cab.IdCuenta,
            cab.IdServicio,
            cab.Fecha,
            c.Turno,
            CAST('CUIDADO' AS VARCHAR(12)) AS Categoria,
            c.Detalle,
            CAST(NULL AS NVARCHAR(200)) AS Medicamento,
            CAST(NULL AS NVARCHAR(100)) AS Dosis,
            CAST(NULL AS NVARCHAR(100)) AS Via,
            CAST(NULL AS NVARCHAR(100)) AS Frecuencia,
            CAST(NULL AS VARCHAR(5)) AS HoraProgramada,
            CAST(NULL AS VARCHAR(20)) AS Estado,
            c.Observacion,
            c.IdEmpleado,
            NULLIF(UPPER(LTRIM(RTRIM(
                ISNULL(e.ApellidoPaterno, '') + ' ' +
                ISNULL(e.ApellidoMaterno, '') + ' ' +
                ISNULL(e.Nombres, '')
            ))), '') AS Responsable,
            c.FechaHora
        FROM dbo.KardexEnfermeria AS cab
        INNER JOIN dbo.KardexCuidado AS c
            ON c.IdKardex = cab.IdKardex
        LEFT JOIN dbo.Empleados AS e
            ON e.IdEmpleado = c.IdEmpleado
        WHERE cab.IdCuenta = @IdCuenta
          AND (@Fecha IS NULL OR cab.Fecha = @Fecha)

        UNION ALL

        SELECT
            cab.IdKardex,
            m.IdKardexMedicamento AS IdDetalle,
            cab.IdNota,
            cab.IdCuenta,
            cab.IdServicio,
            cab.Fecha,
            m.Turno,
            CAST('MEDICAMENTO' AS VARCHAR(12)) AS Categoria,
            CAST(NULL AS NVARCHAR(2000)) AS Detalle,
            m.Medicamento,
            m.Dosis,
            m.Via,
            m.Frecuencia,
            CONVERT(VARCHAR(5), m.HoraProgramada, 108) AS HoraProgramada,
            m.Estado,
            m.Observacion,
            m.IdEmpleado,
            NULLIF(UPPER(LTRIM(RTRIM(
                ISNULL(e.ApellidoPaterno, '') + ' ' +
                ISNULL(e.ApellidoMaterno, '') + ' ' +
                ISNULL(e.Nombres, '')
            ))), '') AS Responsable,
            m.FechaHora
        FROM dbo.KardexEnfermeria AS cab
        INNER JOIN dbo.KardexMedicamento AS m
            ON m.IdKardex = cab.IdKardex
        LEFT JOIN dbo.Empleados AS e
            ON e.IdEmpleado = m.IdEmpleado
        WHERE cab.IdCuenta = @IdCuenta
          AND (@Fecha IS NULL OR cab.Fecha = @Fecha)
    ) AS registros
    ORDER BY Fecha ASC, FechaHora ASC, Categoria ASC, IdDetalle ASC;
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
        d.IdNotaDetalle,
        n.IdNotaEnfermeria,
        n.IdCuenta,
        n.IdPaciente,
        d.IdEmpleado,
        n.IdServicio,
        servicio.Nombre AS Servicio,
        servicio.Nombre AS NombreServicio,
        d.Turno,
        d.Fecha_Hora_Inicio,
        d.Fecha_Hora_Fin,
        d.Subjetivo,
        d.Objetivo,
        d.Analisis,
        d.Plan_,
        d.WongBakerInicio,
        d.WongBakerInicio AS WongBakerScore,
        d.Intervencion,
        d.Evaluacion,
        d.WongBakerEvaluacion,
        LTRIM(RTRIM(
            ISNULL(e.ApellidoPaterno, '') + ' ' +
            ISNULL(e.ApellidoMaterno, '') + ' ' +
            ISNULL(e.Nombres, '')
        )) AS Enfermera,
        LTRIM(RTRIM(
            ISNULL(e.ApellidoPaterno, '') + ' ' +
            ISNULL(e.ApellidoMaterno, '') + ' ' +
            ISNULL(e.Nombres, '')
        )) AS EnfermeraNombre,
        vital.IdSignoVital,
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
    INNER JOIN dbo.NotaEnfermeriaDetalle AS d
        ON d.IdNotaEnfermeria = n.IdNotaEnfermeria
    LEFT JOIN dbo.Empleados AS e
        ON e.IdEmpleado = d.IdEmpleado
    LEFT JOIN dbo.Servicios AS servicio
        ON servicio.IdServicio = n.IdServicio
    OUTER APPLY (
        SELECT TOP (1) sv.*
        FROM dbo.NotaEnfermeriaSignosVitales AS sv
        WHERE sv.IdNotaDetalle = d.IdNotaDetalle
        ORDER BY sv.Fecha_Hora DESC, sv.IdSignoVital DESC
    ) AS vital
    LEFT JOIN dbo.NotaEnfermeriaDiagnostico AS diagnosticoNota
        ON diagnosticoNota.IdNotaDetalle = d.IdNotaDetalle
    LEFT JOIN dbo.Catalogo_NANDA AS nanda
        ON nanda.IdNANDA = diagnosticoNota.IdNANDA
    LEFT JOIN dbo.NotaEnfermeriaPlanServicio AS servicioPlan
        ON servicioPlan.IdNotaDetalle = d.IdNotaDetalle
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
    ORDER BY d.Fecha_Hora_Inicio DESC, d.IdNotaDetalle DESC;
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
    @IdNotaDetalle INT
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
    WHERE servicioPlan.IdNotaDetalle = @IdNotaDetalle;
END
GO

-- 19. dbo.usp_ObtenerUltimoSignoVitalNota
IF OBJECT_ID(N'dbo.usp_ObtenerUltimoSignoVitalNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_ObtenerUltimoSignoVitalNota;
GO

CREATE PROCEDURE dbo.usp_ObtenerUltimoSignoVitalNota
    @IdNotaDetalle INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP (1)
        Peso, Talla, P_Cefalico, P_Abdominal, Hemoglucotest,
        Presion_Arterial, Frec_Cardiaca, Frec_Respiratoria,
        Temperatura, Saturacion
    FROM dbo.NotaEnfermeriaSignosVitales WITH (UPDLOCK, HOLDLOCK)
    WHERE IdNotaDetalle = @IdNotaDetalle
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

-- 21. dbo.usp_VincularKardexNota
IF OBJECT_ID(N'dbo.usp_VincularKardexNota', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_VincularKardexNota;
GO

CREATE PROCEDURE dbo.usp_VincularKardexNota
    @IdNota INT,
    @IdCuenta INT,
    @Fecha DATE
AS
BEGIN
    SET NOCOUNT ON;
    IF OBJECT_ID(N'dbo.KardexEnfermeria', N'U') IS NOT NULL
    BEGIN
        UPDATE dbo.KardexEnfermeria
        SET IdNota = @IdNota
        WHERE IdCuenta = @IdCuenta
          AND Fecha = @Fecha
          AND IdNota IS NULL;
    END
END
GO
