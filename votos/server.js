'use strict';

require('dotenv').config();

const { loadConfig } = require('./config');
const { createVotosApp } = require('./app');
const { generateToken } = require('./token');

function start() {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (error) {
    console.error(`[votos] Error de configuración: ${error.message}`);
    process.exit(1);
  }

  const token = generateToken();
  const app = createVotosApp({ token, frontendOrigin: config.frontendOrigin });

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
