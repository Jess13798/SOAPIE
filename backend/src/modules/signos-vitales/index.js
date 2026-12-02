// Propósito: Punto de entrada del módulo "signos-vitales".

const signosVitalesRepository = require('./repositories/signosVitalesRepository');

module.exports = {
    ...signosVitalesRepository,
};
