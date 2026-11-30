'use strict';

// Normalización de DNI: `trim()` + mayúsculas antes de comparar, almacenar o buscar.
function normalizeDni(value) {
  return String(value ?? '').trim().toUpperCase();
}

module.exports = { normalizeDni };
