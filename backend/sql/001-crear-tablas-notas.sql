-- ============================================================
-- Migración consolidada: tablas base del módulo de Enfermería
-- Archivo: 001-crear-tablas-notas.sql
-- Base: sigh (SQL Server)
--
-- Consolida los scripts numerados (001, 002, 004, 005 y 006):
--   - dbo.NotaEnfermeria (cabecera de hoja) y dbo.NotaEnfermeriaDetalle (evoluciones SOAPIE)
--   - dbo.NotaEnfermeriaSignosVitales
--   - dbo.BalanceHidrico (cabecera de hoja) y dbo.BalanceHidricoDetalle (movimientos)
--   - dbo.KardexEnfermeria (cabecera de hoja), dbo.KardexCuidado y dbo.KardexMedicamento
--
-- Es idempotente: no falla si las tablas, columnas o índices ya existen.
-- ============================================================

SET XACT_ABORT ON;
GO

-- 1. Tablas base: NotaEnfermeria (cabecera = 1 hoja por cuenta/servicio),
--    NotaEnfermeriaDetalle (evoluciones SOAPIE por turno) y NotaEnfermeriaSignosVitales
BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.NotaEnfermeria', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.NotaEnfermeria (
            IdNotaEnfermeria INT IDENTITY(1,1) NOT NULL,
            IdServicio INT NULL,
            IdCuenta INT NULL,
            IdPaciente INT NOT NULL,
            FechaCreacion DATETIME NOT NULL
                CONSTRAINT DF_NotaEnfermeria_FechaCreacion DEFAULT (GETDATE()),
            CONSTRAINT PK_NotaEnfermeria
                PRIMARY KEY (IdNotaEnfermeria)
        );
    END;

    IF OBJECT_ID(N'dbo.NotaEnfermeriaDetalle', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.NotaEnfermeriaDetalle (
            IdNotaDetalle INT IDENTITY(1,1) NOT NULL,
            IdNotaEnfermeria INT NOT NULL,
            IdEmpleado INT NULL,
            Turno VARCHAR(10) NOT NULL,
            Fecha_Hora_Inicio DATETIME NOT NULL,
            Fecha_Hora_Fin DATETIME NULL,
            Subjetivo NVARCHAR(MAX) NOT NULL,
            Objetivo NVARCHAR(MAX) NOT NULL,
            Analisis NVARCHAR(MAX) NOT NULL,
            Plan_ NVARCHAR(MAX) NOT NULL,
            WongBakerInicio TINYINT NULL,
            Intervencion NVARCHAR(MAX) NOT NULL,
            Evaluacion NVARCHAR(MAX) NOT NULL,
            WongBakerEvaluacion TINYINT NULL,
            CONSTRAINT PK_NotaEnfermeriaDetalle
                PRIMARY KEY (IdNotaDetalle),
            CONSTRAINT FK_NotaEnfermeriaDetalle_Nota
                FOREIGN KEY (IdNotaEnfermeria)
                REFERENCES dbo.NotaEnfermeria (IdNotaEnfermeria)
                ON DELETE CASCADE,
            CONSTRAINT CK_NotaEnfermeriaDetalle_WongBakerInicio
                CHECK (WongBakerInicio IS NULL OR WongBakerInicio IN (0, 2, 4, 6, 8, 10)),
            CONSTRAINT CK_NotaEnfermeriaDetalle_WongBakerEvaluacion
                CHECK (WongBakerEvaluacion IS NULL OR WongBakerEvaluacion IN (0, 2, 4, 6, 8, 10))
        );
    END;

    IF OBJECT_ID(N'dbo.NotaEnfermeriaSignosVitales', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.NotaEnfermeriaSignosVitales (
            IdSignoVital INT IDENTITY(1,1) NOT NULL,
            IdNotaDetalle INT NOT NULL,
            IdCuentaatencion INT NULL,
            Fecha_Hora DATETIME NOT NULL,
            IdEmpleado INT NULL,
            Peso DECIMAL(5,2) NULL,
            Talla DECIMAL(5,2) NULL,
            P_Cefalico DECIMAL(5,2) NULL,
            P_Abdominal DECIMAL(5,2) NULL,
            Hemoglucotest DECIMAL(5,2) NULL,
            Presion_Arterial VARCHAR(10) NULL,
            Frec_Cardiaca INT NULL,
            Frec_Respiratoria INT NULL,
            Temperatura DECIMAL(4,2) NULL,
            Saturacion INT NULL,
            CONSTRAINT PK_NotaEnfermeriaSignosVitales
                PRIMARY KEY (IdSignoVital),
            CONSTRAINT FK_NotaEnfermeriaSignosVitales_Detalle
                FOREIGN KEY (IdNotaDetalle)
                REFERENCES dbo.NotaEnfermeriaDetalle (IdNotaDetalle)
                ON DELETE CASCADE
        );
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- 2. Índices de NotaEnfermeria, NotaEnfermeriaDetalle y NotaEnfermeriaSignosVitales
BEGIN TRY
    BEGIN TRANSACTION;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.NotaEnfermeria')
          AND name = N'UX_NotaEnfermeria_Cuenta_Servicio'
    )
    BEGIN
        CREATE UNIQUE NONCLUSTERED INDEX UX_NotaEnfermeria_Cuenta_Servicio
            ON dbo.NotaEnfermeria (IdCuenta, IdServicio)
            WHERE IdCuenta IS NOT NULL AND IdServicio IS NOT NULL;
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.NotaEnfermeria')
          AND name = N'IX_NotaEnfermeria_Paciente_Servicio'
    )
    BEGIN
        CREATE INDEX IX_NotaEnfermeria_Paciente_Servicio
            ON dbo.NotaEnfermeria (IdPaciente, IdServicio);
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.NotaEnfermeriaDetalle')
          AND name = N'IX_NotaEnfermeriaDetalle_Nota_Fecha'
    )
    BEGIN
        CREATE INDEX IX_NotaEnfermeriaDetalle_Nota_Fecha
            ON dbo.NotaEnfermeriaDetalle
                (IdNotaEnfermeria, Fecha_Hora_Inicio DESC, IdNotaDetalle DESC);
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_NotaEnfermeriaSignosVitales_Nota_Fecha'
          AND object_id = OBJECT_ID(N'dbo.NotaEnfermeriaSignosVitales')
    )
    BEGIN
        CREATE INDEX IX_NotaEnfermeriaSignosVitales_Nota_Fecha
            ON dbo.NotaEnfermeriaSignosVitales
                (IdNotaDetalle, Fecha_Hora DESC, IdSignoVital DESC);
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_NotaEnfermeriaSignosVitales_Cuenta_Fecha'
          AND object_id = OBJECT_ID(N'dbo.NotaEnfermeriaSignosVitales')
    )
    BEGIN
        CREATE INDEX IX_NotaEnfermeriaSignosVitales_Cuenta_Fecha
            ON dbo.NotaEnfermeriaSignosVitales
                (IdCuentaatencion, Fecha_Hora DESC, IdSignoVital DESC);
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- 3. Tablas BalanceHidrico (cabecera = 1 hoja por cuenta/fecha) y BalanceHidricoDetalle (ingresos/egresos)
BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.BalanceHidrico', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.BalanceHidrico (
            IdBalance INT IDENTITY(1,1) NOT NULL,
            IdNota INT NULL,
            IdCuenta INT NOT NULL,
            IdServicio INT NULL,
            Fecha DATE NOT NULL,
            FechaCreacion DATETIME NOT NULL
                CONSTRAINT DF_BalanceHidrico_FechaCreacion DEFAULT (GETDATE()),
            CONSTRAINT PK_BalanceHidrico
                PRIMARY KEY (IdBalance),
            CONSTRAINT UQ_BalanceHidrico_Cuenta_Fecha
                UNIQUE (IdCuenta, Fecha)
        );
    END;

    IF OBJECT_ID(N'dbo.BalanceHidricoDetalle', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.BalanceHidricoDetalle (
            IdBalanceDetalle INT IDENTITY(1,1) NOT NULL,
            IdBalance INT NOT NULL,
            Turno VARCHAR(10) NOT NULL,
            Tipo VARCHAR(10) NOT NULL,
            Concepto VARCHAR(50) NOT NULL,
            Cantidad DECIMAL(8,2) NOT NULL,
            IdEmpleado INT NULL,
            FechaHora DATETIME NOT NULL
                CONSTRAINT DF_BalanceHidricoDetalle_FechaHora DEFAULT (GETDATE()),
            CONSTRAINT PK_BalanceHidricoDetalle
                PRIMARY KEY (IdBalanceDetalle),
            CONSTRAINT FK_BalanceHidricoDetalle_Balance
                FOREIGN KEY (IdBalance)
                REFERENCES dbo.BalanceHidrico (IdBalance)
                ON DELETE CASCADE,
            CONSTRAINT CK_BalanceHidricoDetalle_Turno
                CHECK (Turno IN ('M', 'T', 'N')),
            CONSTRAINT CK_BalanceHidricoDetalle_Tipo
                CHECK (Tipo IN ('ingreso', 'egreso')),
            CONSTRAINT CK_BalanceHidricoDetalle_Cantidad
                CHECK (Cantidad >= 0)
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_BalanceHidricoDetalle_Balance_Turno'
          AND object_id = OBJECT_ID(N'dbo.BalanceHidricoDetalle')
    )
    BEGIN
        CREATE INDEX IX_BalanceHidricoDetalle_Balance_Turno
            ON dbo.BalanceHidricoDetalle (IdBalance, Turno, Tipo, Concepto);
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- 4. Tablas KardexEnfermeria (cabecera = 1 hoja por cuenta/fecha),
--    KardexCuidado y KardexMedicamento (secciones de la misma hoja)
BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.KardexEnfermeria', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.KardexEnfermeria (
            IdKardex INT IDENTITY(1,1) NOT NULL,
            IdNota INT NULL,
            IdCuenta INT NOT NULL,
            IdServicio INT NULL,
            Fecha DATE NOT NULL,
            FechaCreacion DATETIME2 NOT NULL
                CONSTRAINT DF_KardexEnfermeria_FechaCreacion DEFAULT SYSDATETIME(),
            CONSTRAINT PK_KardexEnfermeria
                PRIMARY KEY (IdKardex),
            CONSTRAINT UQ_KardexEnfermeria_Cuenta_Fecha
                UNIQUE (IdCuenta, Fecha)
        );
    END;

    IF OBJECT_ID(N'dbo.KardexCuidado', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.KardexCuidado (
            IdKardexCuidado INT IDENTITY(1,1) NOT NULL,
            IdKardex INT NOT NULL,
            Turno VARCHAR(1) NOT NULL,
            Detalle NVARCHAR(2000) NOT NULL,
            Observacion NVARCHAR(1000) NULL,
            IdEmpleado INT NULL,
            FechaHora DATETIME2 NOT NULL
                CONSTRAINT DF_KardexCuidado_FechaHora DEFAULT SYSDATETIME(),
            CONSTRAINT PK_KardexCuidado
                PRIMARY KEY (IdKardexCuidado),
            CONSTRAINT FK_KardexCuidado_Kardex
                FOREIGN KEY (IdKardex)
                REFERENCES dbo.KardexEnfermeria (IdKardex)
                ON DELETE CASCADE,
            CONSTRAINT CK_KardexCuidado_Turno
                CHECK (Turno IN ('M', 'T', 'N'))
        );
    END;

    IF OBJECT_ID(N'dbo.KardexMedicamento', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.KardexMedicamento (
            IdKardexMedicamento INT IDENTITY(1,1) NOT NULL,
            IdKardex INT NOT NULL,
            Turno VARCHAR(1) NOT NULL,
            Medicamento NVARCHAR(200) NOT NULL,
            Dosis NVARCHAR(100) NOT NULL,
            Via NVARCHAR(100) NOT NULL,
            Frecuencia NVARCHAR(100) NOT NULL,
            HoraProgramada TIME(0) NOT NULL,
            Estado VARCHAR(20) NOT NULL,
            Observacion NVARCHAR(1000) NULL,
            IdEmpleado INT NULL,
            FechaHora DATETIME2 NOT NULL
                CONSTRAINT DF_KardexMedicamento_FechaHora DEFAULT SYSDATETIME(),
            CONSTRAINT PK_KardexMedicamento
                PRIMARY KEY (IdKardexMedicamento),
            CONSTRAINT FK_KardexMedicamento_Kardex
                FOREIGN KEY (IdKardex)
                REFERENCES dbo.KardexEnfermeria (IdKardex)
                ON DELETE CASCADE,
            CONSTRAINT CK_KardexMedicamento_Turno
                CHECK (Turno IN ('M', 'T', 'N')),
            CONSTRAINT CK_KardexMedicamento_Estado
                CHECK (Estado IN ('PENDIENTE', 'ADMINISTRADO', 'NO_ADMINISTRADO')),
            CONSTRAINT CK_KardexMedicamento_MotivoNoAdministrado
                CHECK (Estado <> 'NO_ADMINISTRADO' OR NULLIF(LTRIM(RTRIM(Observacion)), '') IS NOT NULL)
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_KardexCuidado_Kardex_FechaHora'
          AND object_id = OBJECT_ID(N'dbo.KardexCuidado')
    )
    BEGIN
        CREATE INDEX IX_KardexCuidado_Kardex_FechaHora
            ON dbo.KardexCuidado (IdKardex, FechaHora);
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_KardexMedicamento_Kardex_FechaHora'
          AND object_id = OBJECT_ID(N'dbo.KardexMedicamento')
    )
    BEGIN
        CREATE INDEX IX_KardexMedicamento_Kardex_FechaHora
            ON dbo.KardexMedicamento (IdKardex, FechaHora);
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
