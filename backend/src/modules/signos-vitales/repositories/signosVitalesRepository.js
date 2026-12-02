// Propósito: Acceso a datos del módulo "signos-vitales".
// Responsable de gestionar el registro y consulta histórica de signos vitales.

const sql = require('mssql');
const dbHelper = require('../../../../dbHelper');

function bindVitales(request, signosVitales, metadata) {
    request.input('idCuentaVital', sql.Int, metadata.idCuenta);
    request.input('fechaVital', sql.DateTime, metadata.fechaHora);
    request.input('idEmpleadoVital', sql.Int, metadata.idEmpleado);
    request.input('peso', sql.Decimal(5, 2), signosVitales.peso);
    request.input('talla', sql.Decimal(5, 2), signosVitales.talla);
    request.input('pCefalico', sql.Decimal(5, 2), signosVitales.pCefalico);
    request.input('pAbdominal', sql.Decimal(5, 2), signosVitales.pAbdominal);
    request.input('hemoglucotest', sql.Decimal(5, 2), signosVitales.hemoglucotest);
    request.input('presionArterial', sql.VarChar(10), signosVitales.presionArterial);
    request.input('frecuenciaCardiaca', sql.Int, signosVitales.frecuenciaCardiaca);
    request.input('frecuenciaRespiratoria', sql.Int, signosVitales.frecuenciaRespiratoria);
    request.input('temperatura', sql.Decimal(4, 2), signosVitales.temperatura);
    request.input('saturacion', sql.Int, signosVitales.saturacionOxigeno);
}

function sameVitales(existing, current) {
    const fields = [
        ['Peso', 'peso'],
        ['Talla', 'talla'],
        ['P_Cefalico', 'pCefalico'],
        ['P_Abdominal', 'pAbdominal'],
        ['Hemoglucotest', 'hemoglucotest'],
        ['Frec_Cardiaca', 'frecuenciaCardiaca'],
        ['Frec_Respiratoria', 'frecuenciaRespiratoria'],
        ['Temperatura', 'temperatura'],
        ['Saturacion', 'saturacionOxigeno'],
    ];

    return fields.every(([databaseField, noteField]) => {
        const existingValue = existing[databaseField];
        const currentValue = current[noteField];
        if (existingValue === null || existingValue === undefined || currentValue === null || currentValue === undefined) {
            return (existingValue === null || existingValue === undefined)
                && (currentValue === null || currentValue === undefined);
        }
        return Number(existingValue) === Number(currentValue);
    }) && (existing.Presion_Arterial || null) === (current.presionArterial || null);
}

function hasVitalValues(vitals) {
    return Object.values(vitals).some(value => value !== null && value !== undefined && value !== '');
}

async function guardarSignosVitalesEnTransaccion(transaction, idNota, nota, isNewNote) {
    let vitalesRegistrados = isNewNote;

    if (!isNewNote) {
        const latestVitalsRequest = transaction.request();
        latestVitalsRequest.input('IdNotaEnfermeria', sql.Int, idNota);
        const latestVitalsResult = await latestVitalsRequest.execute('dbo.usp_ObtenerUltimoSignoVitalNota');
        const latestVitals = latestVitalsResult.recordset[0];
        vitalesRegistrados = latestVitals
            ? !sameVitales(latestVitals, nota.signosVitales)
            : hasVitalValues(nota.signosVitales);
    }

    if (vitalesRegistrados) {
        const vitalRequest = transaction.request();
        vitalRequest.input('idNotaVital', sql.Int, idNota);
        bindVitales(vitalRequest, nota.signosVitales, nota);
        await vitalRequest.execute('dbo.usp_GuardarSignosVitales');
    }

    return vitalesRegistrados;
}

async function getHistorialVitals(idNota, limit = 10, offset = 0) {
    return dbHelper.executeProcedure('dbo.usp_ObtenerHistorialSignosVitales', [
        { name: 'IdNotaEnfermeria', type: sql.Int, value: idNota },
        { name: 'IdCuenta', type: sql.Int, value: null },
        { name: 'Offset', type: sql.Int, value: offset },
        { name: 'Limit', type: sql.Int, value: limit },
    ]);
}

async function getHistorialVitalsPorAtencion(idCuenta, limit = 10, offset = 0) {
    return dbHelper.executeProcedure('dbo.usp_ObtenerHistorialSignosVitales', [
        { name: 'IdNotaEnfermeria', type: sql.Int, value: null },
        { name: 'IdCuenta', type: sql.Int, value: idCuenta },
        { name: 'Offset', type: sql.Int, value: offset },
        { name: 'Limit', type: sql.Int, value: limit },
    ]);
}

module.exports = {
    guardarSignosVitalesEnTransaccion,
    getHistorialVitals,
    getHistorialVitalsPorAtencion,
};
