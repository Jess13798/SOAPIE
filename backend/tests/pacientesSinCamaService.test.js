// Tests del servicio de pacientes sin cama.
// No tocan la base de datos: reemplazan el repositorio por dobles de prueba.
process.env.DOTENV_CONFIG_QUIET = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');
const sql = require('mssql');
const dbHelper = require('../dbHelper');

const pacientesSinCamaRepository = require('../src/modules/pacientes-sin-cama/repositories/pacientesSinCamaRepository');
const pacientesSinCamaService = require('../src/modules/pacientes-sin-cama/services/pacientesSinCamaService');

async function prepararBDTransferenciaFalsa(t, hayNotaPendiente) {
    await dbHelper.closePool();

    const queries = [];
    const transactionState = { committed: false, rolledBack: false };
    const transaction = {
        async begin() {},
        async commit() { transactionState.committed = true; },
        async rollback() { transactionState.rolledBack = true; },
    };

    class FakeTransaction {
        constructor() {
            return transaction;
        }
    }

    t.mock.method(sql, 'connect', async () => ({ async close() {} }));
    t.mock.method(sql, 'Transaction', FakeTransaction);
    t.mock.method(sql.Request.prototype, 'input', function () {
        return this;
    });
    t.mock.method(sql.Request.prototype, 'query', async function (statement) {
        queries.push(statement);
        if (statement.includes('sp_getapplock')) {
            return { recordset: [{ ResultadoBloqueo: 0 }] };
        }
        if (statement.includes('FROM AtencionesEstanciaHospitalaria WITH')) {
            return { recordset: [] };
        }
        if (statement.includes('FROM dbo.NotaEnfermeria')) {
            return {
                recordset: hayNotaPendiente ? [{ IdNotaEnfermeria: 5 }] : [],
            };
        }
        if (statement.includes('SELECT ISNULL(MAX(Secuencia), 0) + 1')) {
            return { recordset: [{ siguiente: 1 }] };
        }
        return { recordset: [], rowsAffected: [1] };
    });

    return { queries, transactionState };
}

function payloadTransferencia() {
    return {
        idAtencion: 20,
        idServicio: 3,
        idPaciente: 100,
        fechaOcupacion: '20261130',
        horaOcupacion: '15:00',
    };
}

/**
 * Implementa la operación "silenciarErrores".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


function silenciarErrores(t) {
    t.mock.method(console, 'error', () => {});
}

test('obtenerPacientesSinCama delega el filtro por servicio', async (t) => {
    silenciarErrores(t);
    const repo = t.mock.method(pacientesSinCamaRepository, 'getPacientesSinCama', async (servicio) => [
        { IdPaciente: 1, SERVICIOFINAL: servicio },
    ]);

    const datos = await pacientesSinCamaService.obtenerPacientesSinCama('HOSPITALIZACION');

    assert.equal(datos.length, 1);
    assert.equal(datos[0].SERVICIOFINAL, 'HOSPITALIZACION');
    assert.equal(repo.mock.callCount(), 1);
    assert.equal(repo.mock.calls[0].arguments[0], 'HOSPITALIZACION');
});

test('asignarCama pasa el payload completo (incluido el usuario del token) al repositorio', async (t) => {
    silenciarErrores(t);
    const payload = {
        IdPaciente: 10,
        IdCuentaAtencion: 20,
        IdCama: 30,
        IdMedicoOrdena: 40,
        idUsuario: 7,
        usuario: 'jperez',
    };
    const repo = t.mock.method(pacientesSinCamaRepository, 'asignarCama', async () => ({
        success: true,
        mensaje: 'Cama asignada correctamente',
    }));

    const resultado = await pacientesSinCamaService.asignarCama(payload);

    assert.equal(resultado.success, true);
    assert.equal(repo.mock.callCount(), 1);
    assert.deepEqual(repo.mock.calls[0].arguments[0], payload);
});

test('moverPacienteDeCama pasa el payload completo al repositorio', async (t) => {
    silenciarErrores(t);
    const payload = { IdPaciente: 10, IdCama: 31, IdCuentaAtencion: 20, idUsuario: 7, usuario: 'jperez' };
    const repo = t.mock.method(pacientesSinCamaRepository, 'moverPacienteDeCama', async () => ({
        success: true,
        mensaje: 'Cama reasignada correctamente',
    }));

    const resultado = await pacientesSinCamaService.moverPacienteDeCama(payload);

    assert.equal(resultado.success, true);
    assert.deepEqual(repo.mock.calls[0].arguments[0], payload);
});

test('registrarTransferenciaEstancia delega y propaga el resultado', async (t) => {
    silenciarErrores(t);
    const payload = {
        idAtencion: 1,
        idServicio: 2,
        fechaOcupacion: '20261009',
        horaOcupacion: '08:00',
    };
    const repo = t.mock.method(
        pacientesSinCamaRepository,
        'registrarTransferenciaEstancia',
        async () => ({ success: true })
    );

    const resultado = await pacientesSinCamaService.registrarTransferenciaEstancia(payload);

    assert.equal(resultado.success, true);
    assert.deepEqual(repo.mock.calls[0].arguments[0], payload);
});

test('registrarTransferenciaEstancia cancela antes de mutar si la cuenta tiene nota sin firmar', async (t) => {
    const { queries, transactionState } = await prepararBDTransferenciaFalsa(t, true);

    try {
        await assert.rejects(
            pacientesSinCamaRepository.registrarTransferenciaEstancia(payloadTransferencia()),
            {
                code: 'PENDING_UNSIGNED_NURSING_NOTE',
                message: /nota de enfermería sin firmar/i,
            },
        );

        assert.ok(queries.some((query) => (
            /WHERE (?:n\.)?IdCuenta = @idAtencion\s+AND (?:d\.)?Fecha_Hora_Fin IS NULL/i.test(query)
        )));
        assert.equal(
            queries.some((query) => /^\s*(UPDATE|INSERT)\b/i.test(query)),
            false,
            'no debe modificar cama, cuenta o estancia',
        );
        assert.equal(transactionState.committed, false);
        assert.equal(transactionState.rolledBack, true);
    } finally {
        await dbHelper.closePool();
    }
});

test('registrarTransferenciaEstancia continúa si la cuenta no tiene notas sin firmar', async (t) => {
    const { transactionState } = await prepararBDTransferenciaFalsa(t, false);

    try {
        const resultado = await pacientesSinCamaRepository.registrarTransferenciaEstancia(
            payloadTransferencia(),
        );

        assert.deepEqual(resultado, { success: true });
        assert.equal(transactionState.committed, true);
        assert.equal(transactionState.rolledBack, false);
    } finally {
        await dbHelper.closePool();
    }
});

test('los servicios propagan el error del repositorio', async (t) => {
    silenciarErrores(t);
    t.mock.method(pacientesSinCamaRepository, 'asignarCama', async () => {
        throw new Error('transaccion fallida');
    });

    await assert.rejects(
        () => pacientesSinCamaService.asignarCama({ IdPaciente: 1, IdCuentaAtencion: 2, IdCama: 3 }),
        /transaccion fallida/
    );
});
