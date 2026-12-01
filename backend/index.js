// Propósito: Punto de entrada del servidor y configuración de rutas.
// Responsable de mantener separadas las reglas de este archivo.

const express = require('express');
const path = require('path');
const zlib = require('zlib');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const cors = require('cors');

const { requiereAuth } = require('./auth');

// Routers por módulo clínico
const authRoutes = require('./src/modules/auth/routes');
const pacientesRoutes = require('./src/modules/pacientes/routes');
const notasRoutes = require('./src/modules/notas/routes');
const pacientesSinCamaRoutes = require('./src/modules/pacientes-sin-cama/routes');
const diagnosticosRoutes = require('./src/modules/diagnosticos/routes');
const medicosRoutes = require('./src/modules/medicos/routes');
const balanceHidricoRoutes = require('./src/modules/balance-hidrico/routes');
const kardexRoutes = require('./src/modules/kardex/routes');
const catalogosRoutes = require('./src/modules/catalogos/routes');
const facturacionRoutes = require('./src/modules/facturacion/routes');

const { ejecutarMigracionesAlArrancar } = require('./src/core/db/migraciones');

const app = express();

// --- MIDDLEWARES ---
// CORS restringido a los orígenes permitidos (configurable con CORS_ORIGIN en .env).
/**
 * Implementa la operación "ORIGENES_PERMITIDOS" mediante una función auxiliar exportable.
 */

const ORIGENES_PERMITIDOS = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174,http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

// Permite ademas los tuneles publicos (ngrok, cloudflare) para compartir
// la app sin desplegarla. El acceso sigue protegido por el token de login.
/**

 * Implementa la operación "esOrigenPermitido".

 * Mantiene aislada la responsabilidad principal de este archivo.

 */

function esOrigenPermitido(origin) {
    if (!origin) return true;
    if (ORIGENES_PERMITIDOS.includes(origin)) return true;
    return /trycloudflare\.com$|ngrok(-free)?\.app$|ngrok\.io$|ngrok-free\.dev$/i.test(origin);
}

// Bloquea de forma explícita los orígenes no permitidos (403) antes de procesar nada.
app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && !esOrigenPermitido(origin)) {
        return res.status(403).json({ success: false, mensaje: 'Origen no permitido (CORS).' });
    }
    next();
});

app.use(cors({ origin: (origin, cb) => cb(null, esOrigenPermitido(origin)) }));
app.use(express.json());

// Compresión gzip ligera para respuestas JSON y estáticos (mejora tiempos en túneles como Cloudflare)
app.use((req, res, next) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!acceptEncoding.includes('gzip')) return next();

    const originalJson = res.json.bind(res);
    res.json = (body) => {
        const payload = Buffer.from(JSON.stringify(body));
        if (payload.length < 1024) {
            return originalJson(body);
        }
        zlib.gzip(payload, (err, compressed) => {
            if (err) return originalJson(body);
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('Vary', 'Accept-Encoding');
            res.setHeader('Content-Length', compressed.length);
            res.end(compressed);
        });
        return res;
    };
    next();
});

// En produccion se sirve el build del frontend (frontend/dist). En desarrollo
// el frontend corre en Vite (5173) y este static es solo respaldo.
const frontendDir = require('fs').existsSync(path.join(__dirname, '../frontend/dist'))
    ? path.join(__dirname, '../frontend/dist')
    : path.join(__dirname, '../frontend');
app.use(express.static(frontendDir, {
    // index.html nunca se cachea: asi un F5 siempre trae el build nuevo.
    // Los assets de Vite ya llevan hash en el nombre, esos si pueden cachearse.
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
    },
}));

// --- RUTAS PÚBLICAS ---
// Solo /api/login. Debe ir ANTES del middleware de protección.
app.use('/api', authRoutes);

// --- PROTECCIÓN DE LA API ---
// A partir de aquí, TODAS las rutas /api requieren un token válido.
app.use('/api', requiereAuth);

// --- RUTAS PROTEGIDAS (por módulo) ---
app.use('/api', pacientesRoutes);
app.use('/api', notasRoutes);
app.use('/api', pacientesSinCamaRoutes);
app.use('/api', diagnosticosRoutes);
app.use('/api', medicosRoutes);
app.use('/api', balanceHidricoRoutes);
app.use('/api', kardexRoutes);
app.use('/api', catalogosRoutes);
app.use('/api', facturacionRoutes);

// Fallback SPA: cualquier ruta que no sea /api ni archivo estatico devuelve
// index.html para que Vue Router resuelva la vista (evita 'Cannot GET /dashboard').
app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    // El HTML de entrada nunca se cachea, para que un F5 traiga el build nuevo.
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(path.join(frontendDir, 'index.html'));
});

// --- INICIO DEL SERVIDOR ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor escuchando en http://localhost:${PORT}`);

    // Aplica al vuelo las migraciones pendientes de `backend/sql`.
    // No bloquea el arranque ni tumba el servidor si la BD no responde.
    ejecutarMigracionesAlArrancar();
});
