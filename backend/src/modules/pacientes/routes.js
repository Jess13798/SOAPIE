// Rutas del módulo de pacientes y catálogo de servicios.
// Se monta en /api, por eso las rutas conservan su nombre completo.

const express = require('express');
const pacientesModule = require('./index');

const router = express.Router();

// Búsqueda global de pacientes para el buscador ágil del frontend.
// Recibe ?q=... y responde un arreglo con los pacientes que coinciden
// por nombre, DNI, historia clínica o número de cuenta.
// Requiere al menos 2 caracteres para evitar devolver todo.
router.get('/pacientes/buscar', async (req, res) => {
    try {
        const texto = (req.query.q || '').toString().trim();
        if (texto.length < 2) {
            return res.json([]);
        }
        const datos = await pacientesModule.buscarPacientes(texto);
        res.json(datos);
    } catch (err) {
        console.error('Error en /api/pacientes/buscar:', err);
        const detalle = err?.code ? `${err.code}: ${err.message}` : err.message;
        res.status(500).json({ success: false, mensaje: 'Error al buscar pacientes', detalle });
    }
});

// Ruta para Pacientes (Lista de pacientes desde BD)
// Acepta parámetro opcional ?servicioId=xxx
router.get('/pacientes', async (req, res) => {
    try {
        const servicioId = req.query.servicioId;
        const datos = await pacientesModule.obtenerPacientes(servicioId);
        res.json(datos);
    } catch (err) {
        console.error('Error en /api/pacientes:', err);
        const detalle = err?.code ? `${err.code}: ${err.message}` : err.message;
        res.status(500).json({ success: false, mensaje: 'Error al cargar pacientes', detalle });
    }
});

// Caché breve en memoria para los servicios hospitalarios (cambian muy poco)
let serviciosCache = { datos: null, expiraEn: 0 };
const SERVICIOS_CACHE_TTL_MS = 5 * 60 * 1000;

// Ruta para obtener lista de servicios
router.get('/servicios', async (req, res) => {
    try {
        const ahora = Date.now();
        if (serviciosCache.datos && ahora < serviciosCache.expiraEn) {
            return res.json(serviciosCache.datos);
        }
        const datos = await pacientesModule.obtenerServicios();
        serviciosCache = { datos, expiraEn: ahora + SERVICIOS_CACHE_TTL_MS };
        res.json(datos);
    } catch (err) {
        res.status(500).send('Error: ' + err.message);
    }
});

module.exports = router;
