-- Clasifica las notas historicas que quedaron con IdServicio NULL.
-- Para notas de cuentas con una sola estancia se usa su servicio de forma
-- deterministica. Las cuentas con varias estancias conservan la estancia
-- mas reciente mientras no exista una migracion con fecha exacta por nota.

IF COL_LENGTH('dbo.NotaEnfermeria', 'IdServicio') IS NOT NULL
BEGIN
    WITH EstanciaMasReciente AS (
        SELECT
            eh.IdAtencion,
            eh.IdServicio,
            ROW_NUMBER() OVER (
                PARTITION BY eh.IdAtencion
                ORDER BY eh.Secuencia DESC
            ) AS rn
        FROM dbo.AtencionesEstanciaHospitalaria AS eh
        WHERE eh.IdServicio IS NOT NULL
    )
    UPDATE n
    SET n.IdServicio = e.IdServicio
    FROM dbo.NotaEnfermeria AS n
    INNER JOIN dbo.Atenciones AS a
        ON a.IdCuentaAtencion = n.IdCuenta
    INNER JOIN EstanciaMasReciente AS e
        ON e.IdAtencion = a.IdAtencion
       AND e.rn = 1
    WHERE n.IdServicio IS NULL;
END;
