const assert = require('node:assert/strict');
const test = require('node:test');
const repository = require('./facturacionServicioFinanciamientoRepository');

function fakeTransaction() {
    const calls = { inputs: [], procedures: [] };
    return {
        calls,
        request() {
            return {
                input(name, type, value) {
                    calls.inputs.push({ name, type, value });
                },
                async execute(procedure) {
                    calls.procedures.push(procedure);
                    return { rowsAffected: [1] };
                },
            };
        },
    };
}

const financiamientoValido = {
    idOrden: 1346947,
    idProducto: 3342,
    idTipoFinanciamiento: 2,
    idFuenteFinanciamiento: 3,
    cantidadFinanciada: 1,
    precioFinanciado: 1.92,
    totalFinanciado: 1.92,
    fechaAutoriza: new Date('2026-11-27T16:35:00Z'),
    idUsuarioAutoriza: 5208,
    idUsuarioAuditoria: 5208,
};

test('agregarServicioFinanciamiento ejecuta el procedimiento oficial en la transacción', async () => {
    const transaction = fakeTransaction();

    await repository.agregarServicioFinanciamiento(financiamientoValido, transaction);

    assert.deepEqual(transaction.calls.procedures, ['dbo.FacturacionServicioFinanciamientosAgregar']);
    assert.equal(transaction.calls.inputs.find(input => input.name === 'idOrden').value, 1346947);
    assert.equal(transaction.calls.inputs.find(input => input.name === 'IdFuenteFinanciamiento').value, 3);
    assert.equal(transaction.calls.inputs.find(input => input.name === 'CantidadFinanciada').value, 1);
    assert.equal(transaction.calls.inputs.find(input => input.name === 'TotalFinanciado').value, 1.92);
});

test('agregarServicioFinanciamiento rechaza datos inválidos antes de ejecutar el procedimiento', async () => {
    const transaction = fakeTransaction();

    await assert.rejects(
        repository.agregarServicioFinanciamiento(
            { ...financiamientoValido, cantidadFinanciada: 0 },
            transaction,
        ),
        { code: 'FACTURACION_INVALID_INPUT' },
    );
    assert.deepEqual(transaction.calls.procedures, []);
});
