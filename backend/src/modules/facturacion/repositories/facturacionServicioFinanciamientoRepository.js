// Propósito: Acceso a datos del financiamiento de servicios CPT.

const sql = require('mssql');

const PROCEDURE = 'dbo.FacturacionServicioFinanciamientosAgregar';
const INVALID_INPUT = 'FACTURACION_INVALID_INPUT';

function createRepositoryError(message) {
    const error = new Error(message);
    error.code = INVALID_INPUT;
    return error;
}

function enteroRequerido(value, fieldName) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 2147483647) {
        throw createRepositoryError(`${fieldName} debe ser un número entero válido.`);
    }
    return parsed;
}

function monto(value, fieldName) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
        throw createRepositoryError(`${fieldName} debe ser un monto no negativo.`);
    }
    return parsed;
}

async function agregarServicioFinanciamiento(datos = {}, transaction) {
    if (!transaction || typeof transaction.request !== 'function') {
        throw createRepositoryError('Se requiere una transacción para registrar el financiamiento del CPT.');
    }

    const idOrden = enteroRequerido(datos.idOrden, 'idOrden');
    const idProducto = enteroRequerido(datos.idProducto, 'idProducto');
    const idTipoFinanciamiento = enteroRequerido(datos.idTipoFinanciamiento, 'IdTipoFinanciamiento');
    const idFuenteFinanciamiento = enteroRequerido(datos.idFuenteFinanciamiento, 'IdFuenteFinanciamiento');
    const cantidadFinanciada = enteroRequerido(datos.cantidadFinanciada, 'CantidadFinanciada');
    const precioFinanciado = monto(datos.precioFinanciado, 'PrecioFinanciado');
    const totalFinanciado = monto(datos.totalFinanciado, 'TotalFinanciado');
    const fechaAutoriza = datos.fechaAutoriza instanceof Date
        ? datos.fechaAutoriza
        : new Date(datos.fechaAutoriza);
    if (Number.isNaN(fechaAutoriza.getTime())) {
        throw createRepositoryError('FechaAutoriza debe ser una fecha válida.');
    }
    const idUsuarioAutoriza = enteroRequerido(datos.idUsuarioAutoriza, 'IdUsuarioAutoriza');
    const idUsuarioAuditoria = enteroRequerido(datos.idUsuarioAuditoria, 'IdUsuarioAuditoria');

    const request = transaction.request();
    request.input('idOrden', sql.Int, idOrden);
    request.input('idProducto', sql.Int, idProducto);
    request.input('IdTipoFinanciamiento', sql.Int, idTipoFinanciamiento);
    request.input('IdFuenteFinanciamiento', sql.Int, idFuenteFinanciamiento);
    request.input('CantidadFinanciada', sql.Int, cantidadFinanciada);
    request.input('PrecioFinanciado', sql.Money, precioFinanciado);
    request.input('TotalFinanciado', sql.Money, totalFinanciado);
    request.input('FechaAutoriza', sql.DateTime, fechaAutoriza);
    request.input('IdUsuarioAutoriza', sql.Int, idUsuarioAutoriza);
    request.input('IdUsuarioAuditoria', sql.Int, idUsuarioAuditoria);
    return request.execute(PROCEDURE);
}

module.exports = {
    agregarServicioFinanciamiento,
    INVALID_INPUT,
};
