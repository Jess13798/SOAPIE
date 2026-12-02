// Repositorio de diagnósticos.
// Encapsula la consulta SQL y deja el servicio libre de detalles de infraestructura.

const sql = require('mssql');
const { query, executeProcedure } = require('../../../../dbHelper');

/**


 * Implementa la operación "getDiagnosticosByCuenta".


 * Mantiene aislada la responsabilidad principal de este archivo.


 */


async function getDiagnosticosByCuenta(idCuentaAtencion) {
    if (!idCuentaAtencion) return [];
    const result = await executeProcedure('dbo.usp_ObtenerDiagnosticosPorCuenta', [
        { name: 'IdCuentaAtencion', type: sql.Int, value: Number(idCuentaAtencion) },
        { name: 'IdAtencionDiagnostico', type: sql.Int, value: null },
    ]);
    return result.recordset || [];
}

/**
 * Consulta el IdDiagnostico correspondiente a un código CIE (ej: 'N39.0')
 * utilizando el procedimiento almacenado oficial de SIGH/GalenHos.
 * Utiliza: dbo.DevuelveIdDIagnostico
 */
/**

 * Implementa la operación "devuelveIdDiagnostico".

 * Mantiene aislada la responsabilidad principal de este archivo.

 */

async function devuelveIdDiagnostico(codigoCIE) {
    if (!codigoCIE) return 0;
    const codigoFormateado = String(codigoCIE).trim().padEnd(7, ' ');
    const result = await executeProcedure('dbo.DevuelveIdDIagnostico', [
        { name: 'Codigo', type: sql.Char(7), value: codigoFormateado },
    ]);
    return result.recordset?.[0]?.iddiagnostico ?? 0;
}

module.exports = {
    getDiagnosticosByCuenta,
    devuelveIdDiagnostico,
};
