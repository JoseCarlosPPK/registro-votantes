'use strict';

require('dotenv').config();

const path = require('node:path');

const { loadConfig } = require('./config');
const { createVotosApp } = require('./app');
const { generateToken } = require('./token');

const DEFAULT_DATA_PATH = path.join(__dirname, 'data', 'votos.json');

function start() {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (error) {
    console.error(`[votos] Error de configuración: ${error.message}`);
    process.exit(1);
  }

  const token = generateToken();

  let app;
  try {
    app = createVotosApp({
      token,
      frontendOrigin: config.frontendOrigin,
      dataPath: DEFAULT_DATA_PATH,
    });
  } catch (error) {
    // por ejemplo, votos/data/votos.json existe pero no es JSON válido
    console.error(`[votos] Error de arranque: ${error.message}`);
    process.exit(1);
  }

  const server = app.listen(config.port, () => {
    console.log(`[votos] API escuchando en http://localhost:${config.port}`);
    console.log(`Votos API token: ${token}`);
  });

  return server;
}

if (require.main === module) {
  start();
}

module.exports = { start };
