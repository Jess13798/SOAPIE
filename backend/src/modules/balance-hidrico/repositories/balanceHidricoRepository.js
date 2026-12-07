// Propósito: Acceso a datos del módulo "balance-hidrico".
// Responsable de mantener separadas las reglas de este archivo.

const sql = require('mssql');
const { executeProcedure } = require('../../../../dbHelper');

/**
 * Implementa la operación "guardarRegistro".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


async function guardarRegistro(nota) {
    const idNota = nota.idNota ? Number(nota.idNota) : null;
    const idCuenta = nota.idCuenta ? Number(nota.idCuenta) : null;
    const idServicio = nota.servicioId ? Number(nota.servicioId) : null;
    const idEmpleado = nota.idEmpleado ? Number(nota.idEmpleado) : null;
    const fecha = nota.fecha || new Date().toISOString().slice(0, 10);
    const turno = nota.turno || 'M';
    const tipo = nota.tipo || 'ingreso';
    const concepto = nota.concepto || '';
    const cantidad = Number(nota.cantidad) || 0;

    const result = await executeProcedure('dbo.usp_GuardarBalanceHidrico', [
        { name: 'IdNota', type: sql.Int, value: idNota },
        { name: 'IdCuenta', type: sql.Int, value: idCuenta },
        { name: 'IdServicio', type: sql.Int, value: idServicio },
        { name: 'Fecha', type: sql.Date, value: fecha },
        { name: 'Turno', type: sql.VarChar(10), value: turno },
        { name: 'Tipo', type: sql.VarChar(10), value: tipo },
        { name: 'Concepto', type: sql.VarChar(50), value: concepto },
        { name: 'Cantidad', type: sql.Decimal(8, 2), value: cantidad },
        { name: 'IdEmpleado', type: sql.Int, value: idEmpleado },
    ]);
    const row = result.recordset?.[0];
    return {
        success: true,
        id: row?.IdBalance ?? null,
        idBalance: row?.IdBalance ?? null,
        idBalanceDetalle: row?.IdBalanceDetalle ?? null,
    };
}

/**
 * Implementa la operación "obtenerRegistros".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */

async function obtenerRegistros(idCuenta, fecha) {
    const cuentaId = idCuenta ? Number(idCuenta) : null;
    if (!cuentaId) return [];
    const result = await executeProcedure('dbo.usp_ObtenerBalanceHidrico', [
        { name: 'IdCuenta', type: sql.Int, value: cuentaId },
        { name: 'Fecha', type: sql.Date, value: fecha || null },
    ]);
    return result.recordset || [];
}

/**
 * Implementa la operación "eliminarRegistro"
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


async function eliminarRegistro(id) {
    const idNum = Number(id);
    if (!idNum) throw new Error('Id inválido');
    await executeProcedure('dbo.usp_EliminarBalanceHidrico', [
        { name: 'IdBalanceDetalle', type: sql.Int, value: idNum },
    ]);
    return { success: true };
}

module.exports = { guardarRegistro, obtenerRegistros, eliminarRegistro };
