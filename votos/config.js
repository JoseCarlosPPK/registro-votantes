'use strict';

const DEFAULT_PORT = 4000;
const PORT_VAR = 'VOTES_PORT';

function parsePort(raw) {
  if (raw === undefined) {
    return DEFAULT_PORT;
  }

  const text = String(raw).trim();
  if (text === '') {
    throw new Error(`${PORT_VAR} no puede estar vacío`);
  }
  if (!/^\d+$/.test(text)) {
    throw new Error(`${PORT_VAR} debe ser un número entero entre 1 y 65535 (recibido: "${raw}")`);
  }

  const port = Number(text);
  if (port < 1 || port > 65535) {
    throw new Error(`${PORT_VAR} debe estar entre 1 y 65535 (recibido: "${raw}")`);
  }
  return port;
}

function parseFrontendOrigin(raw) {
  const value = raw === undefined ? '' : String(raw).trim();
  if (value === '') {
    throw new Error('FRONTEND_ORIGIN es obligatorio y no tiene valor por defecto');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`FRONTEND_ORIGIN no es una URL válida: "${value}"`);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`FRONTEND_ORIGIN debe usar http o https (recibido: "${value}")`);
  }

  return url.origin;
}

function loadConfig(env = process.env) {
  return {
    port: parsePort(env[PORT_VAR]),
    frontendOrigin: parseFrontendOrigin(env.FRONTEND_ORIGIN),
  };
}

module.exports = { loadConfig };
