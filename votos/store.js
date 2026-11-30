'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

const { normalizeDni } = require('./dni');

const DEFAULT_DATA_PATH = path.join(__dirname, 'data', 'votos.json');

function readVotesFile(dataPath) {
  let raw;
  try {
    raw = fs.readFileSync(dataPath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return {}; // no existe -> objeto vacío
    }
    throw new Error(`No se ha podido leer los votos en "${dataPath}": ${error.message}`);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    // JSON corrupto -> fallo explícito, no se sobrescribe
    throw new Error(`El archivo de votos en "${dataPath}" no contiene JSON válido: ${error.message}`);
  }

  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`El archivo de votos en "${dataPath}" debe ser un objeto JSON indexado por DNI`);
  }

  return data;
}

/**
 * Almacén de votos persistente.
 * `votos.json` es un objeto indexado por DNI normalizado: { "12345678Z": { dni, hora } }.
 * Escritura atómica (archivo temporal + rename) y cola de escritura serializada.
 */
function createVotosStore({ dataPath = DEFAULT_DATA_PATH } = {}) {
  const votes = readVotesFile(dataPath); // carga al arrancar; falla si JSON corrupto
  let queue = Promise.resolve();
  let tempCounter = 0;

  async function persist() {
    const dir = path.dirname(dataPath);
    await fsp.mkdir(dir, { recursive: true });
    const tmp = `${dataPath}.${process.pid}.${tempCounter++}.tmp`;
    const json = `${JSON.stringify(votes, null, 2)}\n`;
    try {
      await fsp.writeFile(tmp, json, 'utf8');
      await fsp.rename(tmp, dataPath); // atómico en el mismo directorio
    } catch (error) {
      try {
        await fsp.unlink(tmp);
      } catch {
        // ignorar
      }
      throw error;
    }
  }

  function has(dni) {
    return Object.prototype.hasOwnProperty.call(votes, normalizeDni(dni));
  }

  function get(dni) {
    const key = normalizeDni(dni);
    return has(key) ? { ...votes[key] } : null;
  }

  function all() {
    return Object.values(votes).map((record) => ({ ...record }));
  }

  // Encola la escritura; la comprobación de duplicado y la escritura son atómicas.
  function add(dni, hora) {
    const key = normalizeDni(dni);
    const run = queue.then(async () => {
      if (Object.prototype.hasOwnProperty.call(votes, key)) {
        return { created: false, dni: key, hora: votes[key].hora ?? null };
      }

      const record = { dni: key, hora };
      votes[key] = record;
      try {
        await persist();
      } catch (error) {
        delete votes[key]; // revertir el cambio en memoria si no se puede persistir
        throw error;
      }

      return { created: true, dni: key, hora };
    });

    queue = run.then(
      () => undefined,
      () => undefined,
    );

    return run;
  }

  return { has, get, all, add, dataPath };
}

module.exports = { createVotosStore, DEFAULT_DATA_PATH };
