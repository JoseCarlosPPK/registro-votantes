'use strict';

const express = require('express');
const cors = require('cors');

const { generateToken } = require('./token');

function createCensoApp({ token = generateToken(), frontendOrigin = false } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: frontendOrigin,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type'],
    }),
  );

  // Las rutas de la API del censo se registran antes de este manejador.
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}

module.exports = { createCensoApp };
