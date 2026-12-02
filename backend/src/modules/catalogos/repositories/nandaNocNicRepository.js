// Propósito: Acceso a datos del módulo "catalogos".
// Responsable de mantener separadas las reglas de este archivo.

const sql = require('mssql');
const { executeProcedure } = require('../../../../dbHelper');

/**
 * Implementa la operación "buscarInterrelaciones".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


async function buscarInterrelaciones(buscar = '') {
    const result = await executeProcedure('dbo.usp_BuscarCatalogoNanda', [
        { name: 'Buscar', type: sql.NVarChar(100), value: buscar },
    ]);

    return result.recordset || [];
}

module.exports = {
    buscarInterrelaciones,
};
