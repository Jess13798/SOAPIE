-- Catálogo NANDA y relación opcional con Notas de Enfermería.
-- Solo NANDA (sin NOC ni NIC).
-- Datos académicos de demostración proporcionados para el entorno de pruebas.
SET XACT_ABORT ON;
GO

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.Catalogo_NANDA', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.Catalogo_NANDA (
            IdNANDA INT IDENTITY(1,1) NOT NULL
                CONSTRAINT PK_Catalogo_NANDA PRIMARY KEY,
            Codigo VARCHAR(10) NOT NULL
                CONSTRAINT UQ_Catalogo_NANDA_Codigo UNIQUE,
            Dominio NVARCHAR(100) NULL,
            Clase NVARCHAR(100) NULL,
            Diagnostico NVARCHAR(250) NOT NULL,
            Definicion NVARCHAR(MAX) NULL,
            EsActivo BIT NOT NULL
                CONSTRAINT DF_Catalogo_NANDA_EsActivo DEFAULT (1)
        );
    END;

    INSERT INTO dbo.Catalogo_NANDA (Codigo, Dominio, Clase, Diagnostico)
    SELECT v.Codigo, v.Dominio, v.Clase, v.Diagnostico
    FROM (VALUES
        ('00132', N'Confort', N'Confort físico', N'Dolor agudo'),
        ('00007', N'Seguridad/Protección', N'Termorregulación', N'Hipertermia'),
        ('00004', N'Seguridad/Protección', N'Infección', N'Riesgo de infección'),
        ('00032', N'Actividad/Reposo', N'Respuestas cardiovasculares/pulmonares', N'Patrón respiratorio ineficaz'),
        ('00046', N'Seguridad/Protección', N'Lesión física', N'Deterioro de la integridad cutánea'),
        ('00031', N'Actividad/Reposo', N'Respuestas cardiovasculares/pulmonares', N'Limpieza ineficaz de las vías aéreas'),
        ('00027', N'Nutrición', N'Hidratación', N'Déficit de volumen de líquidos'),
        ('00026', N'Nutrición', N'Hidratación', N'Exceso de volumen de líquidos'),
        ('00047', N'Seguridad/Protección', N'Lesión física', N'Riesgo de deterioro de la integridad cutánea'),
        ('00155', N'Seguridad/Protección', N'Lesión física', N'Riesgo de caídas en adultos'),
        ('00085', N'Actividad/Reposo', N'Actividad/ejercicio', N'Deterioro de la movilidad física'),
        ('00016', N'Eliminación e intercambio', N'Función urinaria', N'Deterioro de la eliminación urinaria'),
        ('00015', N'Eliminación e intercambio', N'Función gastrointestinal', N'Riesgo de estreñimiento'),
        ('00146', N'Afrontamiento/Tolerancia al estrés', N'Respuestas de afrontamiento', N'Ansiedad'),
        ('00134', N'Confort', N'Confort físico', N'Náuseas'),
        ('00108', N'Actividad/Reposo', N'Autocuidado', N'Déficit de autocuidado: baño'),
        ('00102', N'Actividad/Reposo', N'Autocuidado', N'Déficit de autocuidado: alimentación'),
        ('00179', N'Metabolismo', N'Regulación de la glucemia', N'Riesgo de nivel de glucemia inestable'),
        ('00204', N'Actividad/Reposo', N'Respuestas cardiovasculares/pulmonares', N'Perfusión tisular periférica ineficaz'),
        ('00006', N'Seguridad/Protección', N'Termorregulación', N'Hipotermia'),
        ('00095', N'Actividad/Reposo', N'Sueño/reposo', N'Insomnio'),
        ('00126', N'Percepción/Cognición', N'Cognición', N'Conocimientos deficientes'),
        ('00002', N'Nutrición', N'Ingestión', N'Desequilibrio nutricional: inferior a las necesidades'),
        ('00198', N'Actividad/Reposo', N'Sueño/reposo', N'Trastorno del patrón de sueño'),
        ('00028', N'Nutrición', N'Hidratación', N'Riesgo de déficit de volumen de líquidos'),
        ('00025', N'Nutrición', N'Hidratación', N'Riesgo de desequilibrio del volumen de líquidos'),
        ('00266', N'Seguridad/Protección', N'Infección', N'Riesgo de infección de la herida quirúrgica'),
        ('00249', N'Seguridad/Protección', N'Lesión física', N'Riesgo de úlcera por presión'),
        ('00148', N'Afrontamiento/Tolerancia al estrés', N'Respuestas de afrontamiento', N'Temor'),
        ('00030', N'Eliminación e intercambio', N'Función respiratoria', N'Deterioro del intercambio de gases')
    ) AS v(Codigo, Dominio, Clase, Diagnostico)
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.Catalogo_NANDA AS n WHERE n.Codigo = v.Codigo
    );

    IF OBJECT_ID(N'dbo.NotaEnfermeriaDiagnostico', N'U') IS NULL
       AND OBJECT_ID(N'dbo.NotaEnfermeriaDetalle', N'U') IS NOT NULL
    BEGIN
        CREATE TABLE dbo.NotaEnfermeriaDiagnostico (
            IdNotaDetalle INT NOT NULL,
            IdNANDA INT NOT NULL,
            CONSTRAINT PK_NotaEnfermeriaDiagnostico
                PRIMARY KEY (IdNotaDetalle, IdNANDA),
            CONSTRAINT FK_NotaEnfermeriaDiagnostico_Detalle
                FOREIGN KEY (IdNotaDetalle)
                REFERENCES dbo.NotaEnfermeriaDetalle (IdNotaDetalle)
                ON DELETE CASCADE,
            CONSTRAINT FK_NotaEnfermeriaDiagnostico_NANDA
                FOREIGN KEY (IdNANDA)
                REFERENCES dbo.Catalogo_NANDA (IdNANDA)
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
