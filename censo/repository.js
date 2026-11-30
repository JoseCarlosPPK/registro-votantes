'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_DATA_PATH = path.join(__dirname, 'data', 'censo.json');

/**
 * Normaliza un DNI para comparar: `trim()` + mayúsculas.
 * Cualquier valor no-string se trata como cadena; `null`/`undefined` como ''.
 */
function normalizeDni(value) {
  return String(value ?? '').trim().toUpperCase();
}

function readCenso(dataPath) {
  let raw;
  try {
    raw = fs.readFileSync(dataPath, 'utf8');
  } catch (error) {
    throw new Error(`No se ha podido leer el censo en "${dataPath}": ${error.message}`);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new Error(`El censo en "${dataPath}" no contiene JSON válido: ${error.message}`);
  }

  if (!Array.isArray(data)) {
    throw new Error(`El censo en "${dataPath}" debe ser un array JSON de personas`);
  }

  return data;
}

/**
 * Crea un repositorio de censo de solo lectura.
 * Lee y parsea el archivo una única vez al crearse y mantiene los datos en memoria.
 */
function createCensoRepository({ dataPath = DEFAULT_DATA_PATH } = {}) {
  const entries = readCenso(dataPath).map((persona) => ({
    persona,
    dniNormalizado: normalizeDni(persona?.dni),
  }));

  return {
    findByDni(dni) {
      const target = normalizeDni(dni);
      if (target === '') {
        return [];
      }

      return entries
        .filter((entry) => entry.dniNormalizado === target)
        .map((entry) =>
          entry.persona !== null && typeof entry.persona === 'object'
            ? { ...entry.persona }
            : entry.persona,
        );
    },
  };
}

module.exports = { normalizeDni, createCensoRepository };
