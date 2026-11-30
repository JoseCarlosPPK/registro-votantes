'use strict';

require('dotenv').config();

const { loadConfig } = require('./config');
const { createCensoApp } = require('./app');
const { generateToken } = require('./token');

function start() {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (error) {
    console.error(`[censo] Error de configuración: ${error.message}`);
    process.exit(1);
  }

  const token = generateToken();
  const app = createCensoApp({ token, frontendOrigin: config.frontendOrigin });

  const server = app.listen(config.port, () => {
    console.log(`[censo] API escuchando en http://localhost:${config.port}`);
    console.log(`Censo API token: ${token}`);
  });

  return server;
}

if (require.main === module) {
  start();
}

module.exports = { start };
