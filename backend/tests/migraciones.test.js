// Tests del módulo de migraciones.
// No tocan la base: solo pruebas de las funciones puras (listar / separar).
process.env.DOTENV_CONFIG_QUIET = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { listarMigraciones, separarLotes } = require('../src/core/db/migraciones');

test('separarLotes parte por lineas GO y descarta lotes vacios', () => {
    const sql = [
        'CREATE TABLE x (a int);',
        'GO',
        '',
        'PRINT ' + "'hola';",
        'GO',
    ].join('\n');

    const lotes = separarLotes(sql);
    assert.equal(lotes.length, 2);
    assert.match(lotes[0], /CREATE TABLE/);
    assert.equal(lotes[1], "PRINT 'hola';");
});

test('separarLotes no parte un GO dentro de un string', () => {
    const lotes = separarLotes("SELECT 'GO' AS x;");
    assert.equal(lotes.length, 1);
});

test('listarMigraciones devuelve .sql ordenados y sin scripts NOC/NIC', () => {
    const archivos = listarMigraciones();
    assert.ok(archivos.length >= 3);
    assert.ok(archivos.every((n) => n.toLowerCase().endsWith('.sql')));
    assert.deepEqual(
        archivos,
        [...archivos].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
    );
    assert.ok(archivos.includes('001-crear-tablas-notas.sql'));
    assert.ok(archivos.includes('catalogo-nanda.sql'));
    assert.ok(archivos.includes('nota-enfermeria-plan-servicio.sql'));
    assert.ok(archivos.includes('sp-modulo-enfermeria.sql'));
    assert.ok(
        archivos.indexOf('001-crear-tablas-notas.sql')
        < archivos.indexOf('nota-enfermeria-plan-servicio.sql'),
        'la tabla de servicios planificados debe crearse después de NotaEnfermeria',
    );
    assert.ok(!archivos.includes('catalogo-nanda-noc-nic.sql'));
    assert.ok(!archivos.includes('nota-enfermeria-plan-cuidado.sql'));
    assert.ok(!archivos.includes('002-ajustes-notas-enfermeria.sql'));
    assert.ok(!archivos.includes('004-nota-enfermeria-servicio.sql'));
    assert.ok(!archivos.includes('005-balance-hidrico.sql'));
    assert.ok(!archivos.includes('006-kardex.sql'));
});

test('separarLotes parte el 001 consolidado (que usa GO)', () => {
    const ruta = path.join(__dirname, '..', 'sql', '001-crear-tablas-notas.sql');
    const lotes = separarLotes(fs.readFileSync(ruta, 'utf8'));
    assert.ok(lotes.length >= 4);
    assert.ok(lotes.every((lote) => !/^[ \t]*GO[ \t]*;?[ \t]*$/im.test(lote)));
});

test('el 001 consolidado define NotaEnfermeria, SignosVitales, BalanceHidrico y KardexEnfermeria', () => {
    const sql = fs.readFileSync(
        path.join(__dirname, '..', 'sql', '001-crear-tablas-notas.sql'),
        'utf8',
    );
    assert.match(sql, /CREATE TABLE dbo\.NotaEnfermeria\b/i);
    assert.match(sql, /CREATE TABLE dbo\.NotaEnfermeriaDetalle/i);
    assert.match(sql, /CREATE TABLE dbo\.NotaEnfermeriaSignosVitales/i);
    assert.match(sql, /CREATE TABLE dbo\.BalanceHidrico/i);
    assert.match(sql, /CREATE TABLE dbo\.BalanceHidricoDetalle/i);
    assert.match(sql, /CREATE TABLE dbo\.KardexEnfermeria/i);
    assert.match(sql, /CREATE TABLE dbo\.KardexCuidado/i);
    assert.match(sql, /CREATE TABLE dbo\.KardexMedicamento/i);
    assert.match(sql, /CHECK\s*\(WongBakerInicio IS NULL OR WongBakerInicio IN \(0, 2, 4, 6, 8, 10\)\)/i);
    assert.match(sql, /CHECK\s*\(WongBakerEvaluacion IS NULL OR WongBakerEvaluacion IN \(0, 2, 4, 6, 8, 10\)\)/i);
    assert.match(sql, /UX_NotaEnfermeria_Cuenta_Servicio/i);
    assert.match(sql, /IX_NotaEnfermeria_Paciente_Servicio/i);
    assert.match(sql, /IX_NotaEnfermeriaDetalle_Nota_Fecha/i);
    assert.match(sql, /IX_NotaEnfermeriaSignosVitales_Nota_Fecha/i);
    assert.match(sql, /IX_NotaEnfermeriaSignosVitales_Cuenta_Fecha/i);
    assert.match(sql, /UQ_BalanceHidrico_Cuenta_Fecha/i);
    assert.match(sql, /IX_BalanceHidricoDetalle_Balance_Turno/i);
    assert.match(sql, /UQ_KardexEnfermeria_Cuenta_Fecha/i);
    assert.match(sql, /IX_KardexCuidado_Kardex_FechaHora/i);
    assert.match(sql, /IX_KardexMedicamento_Kardex_FechaHora/i);
});

test('el catálogo solo define NANDA y NotaEnfermeriaDiagnostico, sin NOC ni NIC', () => {
    const sql = fs.readFileSync(
        path.join(__dirname, '..', 'sql', 'catalogo-nanda.sql'),
        'utf8',
    );
    assert.match(sql, /CREATE TABLE dbo\.Catalogo_NANDA/i);
    assert.match(sql, /CREATE TABLE dbo\.NotaEnfermeriaDiagnostico/i);
    assert.doesNotMatch(sql, /Catalogo_NOC|Catalogo_NIC|NANDA_Interrelacion|NotaEnfermeriaPlanNOC|NotaEnfermeriaPlanNIC/i);
});

test('el esquema de notas crea una relación para los servicios planificados', () => {
    const sql = fs.readFileSync(
        path.join(__dirname, '..', 'sql', 'nota-enfermeria-plan-servicio.sql'),
        'utf8',
    );
    assert.match(sql, /CREATE TABLE dbo\.NotaEnfermeriaPlanServicio/i);
    assert.match(sql, /FOREIGN KEY \(IdNotaDetalle\)[\s\S]*?REFERENCES dbo\.NotaEnfermeriaDetalle/i);
    assert.match(sql, /FOREIGN KEY \(IdProducto\)[\s\S]*?REFERENCES dbo\.FactCatalogoServicios \(IdProducto\)/i);
    assert.match(sql, /CodigoServicio VARCHAR\(20\) NOT NULL/i);
    assert.match(sql, /NombreServicio VARCHAR\(255\) NOT NULL/i);
    assert.match(sql, /Cantidad INT NOT NULL/i);
    assert.match(sql, /CodigoCIE10 VARCHAR\(10\) NULL/i);
});
