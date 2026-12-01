-- Asegura el codigo CIE-10 en planes de servicio ya creados.
IF OBJECT_ID(N'dbo.NotaEnfermeriaPlanServicio', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.NotaEnfermeriaPlanServicio', N'CodigoCIE10') IS NULL
BEGIN
    ALTER TABLE dbo.NotaEnfermeriaPlanServicio
        ADD CodigoCIE10 VARCHAR(10) NULL;
END;
