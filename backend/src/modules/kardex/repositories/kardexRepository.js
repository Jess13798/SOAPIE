// Propósito: Acceso a datos del módulo "kardex".
// Responsable de mantener separadas las reglas de este archivo.

const sql = require('mssql');
const { executeProcedure } = require('../../../../dbHelper');

/**
 * Implementa la operación "guardarRegistro".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


async function guardarRegistro(registro) {
    const result = await executeProcedure('dbo.usp_GuardarKardexEnfermeria', [
        { name: 'IdNota', type: sql.Int, value: registro.idNota ?? null },
        { name: 'IdCuenta', type: sql.Int, value: registro.idCuenta },
        { name: 'IdServicio', type: sql.Int, value: registro.idServicio },
        { name: 'Fecha', type: sql.Date, value: registro.fecha },
        { name: 'Turno', type: sql.VarChar(1), value: registro.turno },
        { name: 'Categoria', type: sql.VarChar(12), value: registro.categoria },
        { name: 'Detalle', type: sql.NVarChar(2000), value: registro.detalle },
        { name: 'Medicamento', type: sql.NVarChar(200), value: registro.medicamento },
        { name: 'Dosis', type: sql.NVarChar(100), value: registro.dosis },
        { name: 'Via', type: sql.NVarChar(100), value: registro.via },
        { name: 'Frecuencia', type: sql.NVarChar(100), value: registro.frecuencia },
        { name: 'HoraProgramada', type: sql.VarChar(5), value: registro.horaProgramada },
        { name: 'Estado', type: sql.VarChar(20), value: registro.estado },
        { name: 'Observacion', type: sql.NVarChar(1000), value: registro.observacion },
        { name: 'IdEmpleado', type: sql.Int, value: registro.idEmpleado },
    ]);

    const row = result.recordset?.[0];
    return {
        success: true,
        id: row?.IdKardex ?? null,
        idKardex: row?.IdKardex ?? null,
        idDetalle: row?.IdDetalle ?? null,
    };
}

/**
 * Implementa la operación "obtenerRegistros".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


async function obtenerRegistros(idCuenta, fecha) {
    const result = await executeProcedure('dbo.usp_ObtenerKardexEnfermeria', [
        { name: 'IdCuenta', type: sql.Int, value: idCuenta },
        { name: 'Fecha', type: sql.Date, value: fecha || null },
    ]);
    return result.recordset || [];
}

module.exports = { guardarRegistro, obtenerRegistros };
