// Propósito: Acceso a datos del módulo "notas".
// Responsable de mantener separadas las reglas de este archivo.

const assert = require('node:assert/strict');
const test = require('node:test');
const notasRepository = require('./notasRepository');
const notasService = require('../services/notasService');
const dbHelper = require('../../../../dbHelper');

function guardarNota(nota) {
    return notasService.guardarNota(nota, '300');
}

/**
 * Implementa la operación "notePayload".
 * Mantiene aislada la responsabilidad principal de este archivo.
 */


function notePayload(overrides = {}) {
    const payload = {
        pacienteId: '100',
        idCuenta: '200',
        idEmpleado: '300',
        fecha: '2026-10-09',
        hora: '12:00',
        turno: 'dia',
        subjetivo: 'Refiere dolor',
        objetivo: 'Paciente consciente',
        analisis: 'Dolor referido',
        plan: 'Vigilancia y manejo del dolor',
        intervencion: 'Se brinda cuidado',
        evaluacion: 'Tolera la intervención',
        signosVitales: {
            peso: '60',
            talla: '160',
            pCefalico: '55',
            pAbdominal: '80',
            hemoglucotest: '95',
            presionArterial: '120/80',
            frecuenciaCardiaca: '80',
            frecuenciaRespiratoria: '18',
            temperatura: '36.7',
            saturacionOxigeno: '98',
        },
        planCuidados: [],
    };
    return {
        ...payload,
        ...overrides,
        signosVitales: { ...payload.signosVitales, ...overrides.signosVitales },
    };
}

test('getAllNotas delegates to dbo.usp_ObtenerNotasEnfermeria stored procedure', async (context) => {
    let procedureName;
    context.mock.method(dbHelper, 'executeProcedure', async (name) => {
        procedureName = name;
        return { recordset: [] };
    });

    await notasRepository.getAllNotas();

    assert.equal(procedureName, 'dbo.usp_ObtenerNotasEnfermeria');
});

test('guardarNota rejects a note without a valid patient id', async () => {
    await assert.rejects(guardarNota({
        fecha: '2026-10-09',
        hora: '12:00',
    }), { code: 'NOTAS_INVALID_INPUT' });
});

test('guardarNota normalizes selections and persists the SOAPIE payload', async (context) => {
    let savedNote;
    context.mock.method(notasRepository, 'guardarNotaCompleta', async (note) => {
        savedNote = note;
        return { id: 81, vitalesRegistrados: true };
    });

    const result = await guardarNota(notePayload({
        id: 'draft-1',
        turno: 'noche',
        subjetivo: 'Refiere dolor',
        signosVitales: { temperatura: '36.7', frecuenciaCardiaca: '80' },
        planCuidados: [
            {
                idNANDA: 1,
                comentario: '  Dolor referido en hipogastrio  ',
                nocIds: [10, 10],
                nicIds: [20],
                nicRealizadasIds: [20],
                nocMetas: { 10: '  Meta inicial  ' },
                nocEvaluaciones: { 10: '  Evolución favorable  ' },
            },
            { idNANDA: 1, nocIds: [11], nicIds: [] },
        ],
    }));

    assert.equal(result.success, true);
    assert.equal(result.id, 81);
    assert.equal(result.vitalesRegistrados, true);
    assert.ok(result.turno === 'dia' || result.turno === 'noche');
    assert.equal(savedNote.idNota, null);
    assert.equal(savedNote.idPaciente, 100);
    assert.equal(savedNote.idCuenta, 200);
    assert.equal(savedNote.idEmpleado, 300);
    assert.ok(
        savedNote.turno === 'dia' || savedNote.turno === 'noche',
        'el turno se deriva de la hora del servidor, ya no se copia del usuario'
    );
    assert.equal(savedNote.signosVitales.temperatura, 36.7);
    assert.equal(savedNote.signosVitales.frecuenciaCardiaca, 80);
    assert.deepEqual(savedNote.planCuidados, [
        {
            idNANDA: 1,
            comentario: 'Dolor referido en hipogastrio',
            nocIds: [10, 11],
            nicIds: [20],
            nicRealizadasIds: [20],
            nicNoRealizadas: {},
            nocMetas: { 10: 'Meta inicial' },
            nocEvaluaciones: { 10: 'Evolución favorable' },
        },
    ]);
});

test('guardarNota usa el IdEmpleado autenticado y no el enviado por el cliente', async (context) => {
    let savedNote;
    context.mock.method(notasRepository, 'guardarNotaCompleta', async (note) => {
        savedNote = note;
        return { id: 82, vitalesRegistrados: true };
    });

    await notasService.guardarNota(notePayload({ idEmpleado: '999' }), '300');

    assert.equal(savedNote.idEmpleado, 300);
});

test('guardarNota requiere una identidad de empleado autenticada', async () => {
    await assert.rejects(
        notasService.guardarNota(notePayload()),
        { code: 'NOTAS_INVALID_INPUT' },
    );
});

test('guardarNota conserva el motivo de una NIC no realizada', async (context) => {
    let savedNote;
    context.mock.method(notasRepository, 'guardarNotaCompleta', async (note) => {
        savedNote = note;
        return { id: 81, vitalesRegistrados: true };
    });

    await guardarNota(notePayload({
        planCuidados: [{
            idNANDA: 1,
            nocIds: [],
            nicIds: [20, 21],
            nicRealizadasIds: [20],
            nicNoRealizadas: { 21: '  paciente en ayunas  ', 99: 'no planificada' },
        }],
    }));

    // Solo se guarda el motivo de una NIC planificada y no realizada, recortado.
    assert.deepEqual(savedNote.planCuidados[0].nicNoRealizadas, { 21: 'paciente en ayunas' });
});

test('guardarNota rejects a performed NIC that was not planned', async () => {
    await assert.rejects(guardarNota(notePayload({
        planCuidados: [{ idNANDA: 1, nocIds: [], nicIds: [20], nicRealizadasIds: [21] }],
    })), { code: 'NOTAS_INVALID_INPUT' });
});

test('guardarNota drops NOC values that do not belong to selected NOC ids', async (context) => {
    let savedNote;
    context.mock.method(notasRepository, 'guardarNotaCompleta', async (note) => {
        savedNote = note;
        return { id: 81, vitalesRegistrados: true };
    });

    await guardarNota(notePayload({
        planCuidados: [{
            idNANDA: 1,
            nocIds: [10],
            nicIds: [],
            nocMetas: { 10: 'Meta', 11: 'No seleccionada' },
            nocEvaluaciones: { 10: 'Observado', 11: 'Sin selección' },
        }],
    }));

    assert.deepEqual(savedNote.planCuidados[0].nocMetas, { 10: 'Meta' });
    assert.deepEqual(savedNote.planCuidados[0].nocEvaluaciones, { 10: 'Observado' });
});

test('guardarNota rejects oxygen saturation above 100 percent', async (context) => {
    const save = context.mock.method(notasRepository, 'guardarNotaCompleta', async () => 81);
    await assert.rejects(guardarNota(notePayload({
        signosVitales: { saturacionOxigeno: '101' },
    })), { code: 'NOTAS_INVALID_INPUT' });
    assert.equal(save.mock.callCount(), 0);
});

test('guardarNota rejects pressure with diastolic value greater than systolic', async () => {
    await assert.rejects(guardarNota(notePayload({
        signosVitales: { presionArterial: '70/80' },
    })), { code: 'NOTAS_INVALID_INPUT' });
});

test('guardarNota accepts decimal vital values with two fractional digits', async (context) => {
    let savedNote;
    context.mock.method(notasRepository, 'guardarNotaCompleta', async (note) => {
        savedNote = note;
        return { id: 81, vitalesRegistrados: true };
    });

    await guardarNota(notePayload({
        signosVitales: { peso: '0.29' },
    }));

    assert.equal(savedNote.signosVitales.peso, 0.29);
});

test('guardarNota rejects decimal vital values with more than two fractional digits', async () => {
    await assert.rejects(guardarNota(notePayload({
        signosVitales: { peso: '0.291' },
    })), { code: 'NOTAS_INVALID_INPUT' });
});

test('guardarNota requires every vital sign when creating a note', async (context) => {
    const save = context.mock.method(notasRepository, 'guardarNotaCompleta', async () => 81);
    await assert.rejects(guardarNota(notePayload({
        signosVitales: { peso: '' },
    })), { code: 'NOTAS_INVALID_INPUT' });
    assert.equal(save.mock.callCount(), 0);
});

test('guardarNota allows SOAPIE edits without a complete new vital-sign set', async (context) => {
    let savedNote;
    context.mock.method(notasRepository, 'guardarNotaCompleta', async (note) => {
        savedNote = note;
        return { id: 81, vitalesRegistrados: false };
    });

    const result = await guardarNota(notePayload({
        id: '81',
        signosVitales: {
            peso: '',
            talla: '',
            pCefalico: '',
            pAbdominal: '',
            hemoglucotest: '',
            presionArterial: '',
            frecuenciaCardiaca: '',
            frecuenciaRespiratoria: '',
            temperatura: '',
            saturacionOxigeno: '',
        },
    }));

    assert.equal(savedNote.idNota, 81);
    assert.equal(result.success, true);
    assert.equal(result.id, 81);
    assert.equal(result.vitalesRegistrados, false);
    assert.equal(result.fecha, savedNote.fechaInicio.toISOString().slice(0, 10));
    const horaLocal = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Lima',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).format(savedNote.fechaInicio);
    assert.equal(result.hora, horaLocal);
    assert.equal(result.fechaFirmada, '');
    assert.equal(result.horaFirmada, '');
    assert.equal(result.isFirmada, false);
    assert.ok(result.turno === 'dia' || result.turno === 'noche');
});

test('guardarNota rejects comments longer than the database column limit', async () => {
    await assert.rejects(guardarNota(notePayload({
        planCuidados: [{ idNANDA: 1, comentario: 'x'.repeat(1001) }],
    })), { code: 'NOTAS_INVALID_INPUT' });
});

test('obtenerNotas groups selected NOC and NIC under each note diagnosis', async (context) => {
    context.mock.method(notasRepository, 'getAllNotas', async () => ({
        recordset: [
            {
                IdNotaEnfermeria: 81,
                IdPaciente: 100,
                IdCuenta: 200,
                IdServicio: 218,
                NombreServicio: 'Hospitalización Cirugía',
                EnfermeraNombre: 'Sánchez Sánchez Hilda Yolanda',
                Fecha_Hora_Inicio: new Date('2026-10-09T12:00:00Z'),
                IdSignoVital: 5,
                Temperatura: 36.7,
                PlanIdNANDA: 1,
                PlanCodigoNANDA: 'N1',
                PlanDiagnosticoNANDA: 'Diagnóstico de prueba',
                PlanComentarioNANDA: 'Hallazgo asociado al diagnóstico',
                PlanIdNOC: 10,
                PlanCodigoNOC: 'R1',
                PlanResultadoNOC: 'Resultado',
                PlanMetaNOC: 'Meta esperada',
                PlanResultadoObservadoNOC: 'Resultado observado',
            },
            {
                IdNotaEnfermeria: 81,
                IdPaciente: 100,
                IdCuenta: 200,
                Fecha_Hora_Inicio: new Date('2026-10-09T12:00:00Z'),
                IdSignoVital: 5,
                Temperatura: 36.7,
                PlanIdNANDA: 1,
                PlanCodigoNANDA: 'N1',
                PlanDiagnosticoNANDA: 'Diagnóstico de prueba',
                PlanIdNIC: 20,
                PlanCodigoNIC: 'I1',
                PlanIntervencionNIC: 'Intervención',
                PlanNICRealizada: true,
            },
        ],
    }));

    const [nota] = await notasService.obtenerNotas();

    assert.equal(nota.id, '81');
    assert.equal(nota.servicioId, 218);
    assert.equal(nota.servicio, 'Hospitalización Cirugía');
    assert.equal(nota.enfermera, 'Sánchez Sánchez Hilda Yolanda');
    assert.equal(nota.signosVitales.temperatura, '36.7');
    assert.equal(nota.planCuidados.length, 1);
    assert.equal(nota.planCuidados[0].comentario, 'Hallazgo asociado al diagnóstico');
    assert.deepEqual(nota.planCuidados[0].nocIds, [10]);
    assert.deepEqual(nota.planCuidados[0].nicIds, [20]);
    assert.deepEqual(nota.planCuidados[0].nocMetas, { 10: 'Meta esperada' });
    assert.deepEqual(nota.planCuidados[0].nocEvaluaciones, { 10: 'Resultado observado' });
    assert.deepEqual(nota.planCuidados[0].nicRealizadasIds, [20]);
});

test('obtenerHistorialVitalsPorAtencion filters and paginates by account id', async (context) => {
    let query;
    context.mock.method(notasRepository, 'getHistorialVitalsPorAtencion', async (...args) => {
        query = args;
        return { recordset: [{ IdSignoVital: 9, NombreEmpleado: 'ENFERMERA DE PRUEBA' }] };
    });

    const result = await notasService.obtenerHistorialVitalsPorAtencion('200', 20, 40);

    assert.deepEqual(query, [200, 20, 40]);
    assert.equal(result[0].NombreEmpleado, 'ENFERMERA DE PRUEBA');
});

test('obtenerHistorialVitalsPorAtencion rejects an invalid account id', async () => {
    await assert.rejects(notasService.obtenerHistorialVitalsPorAtencion('cuenta-invalida'), {
        code: 'NOTAS_INVALID_INPUT',
    });
});
