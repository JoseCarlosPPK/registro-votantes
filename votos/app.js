'use strict';

const express = require('express');
const cors = require('cors');

const { generateToken, isAuthorized } = require('./token');
const { normalizeDni } = require('./dni');
const { createVotosStore, DEFAULT_DATA_PATH } = require('./store');
const { serializeVotosCsv } = require('./csv');
const { buildExportFilename } = require('./export-filename');

function notFound(res) {
  res.status(404).json({ error: 'Not found' });
}

function badRequest(res) {
  res.status(400).json({ error: 'Bad Request' });
}

function createVotosApp({
  token = generateToken(),
  frontendOrigin = false,
  store,
  dataPath = DEFAULT_DATA_PATH,
  clock = () => new Date(),
} = {}) {
  const app = express();
  const votesStore = store ?? createVotosStore({ dataPath });

  app.disable('x-powered-by');

  // CORS restringido a FRONTEND_ORIGIN; el preflight se gestiona explícitamente
  // para dar precedencia 204 sobre 404/401. Solo se concede acceso si el `Origin`
  // de la petición coincide exactamente con `frontendOrigin`.
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (frontendOrigin === false || frontendOrigin === undefined || frontendOrigin === null) {
          callback(null, false);
          return;
        }
        if (requestOrigin === undefined || requestOrigin === null || requestOrigin === 'null') {
          callback(null, false);
          return;
        }
        callback(null, requestOrigin === frontendOrigin ? requestOrigin : false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      preflightContinue: true,
    }),
  );

  const requireAuth = (req, res, next) => {
    if (!isAuthorized(req, token)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    next();
  };

  const noContent = (req, res) => res.status(204).end();

  // Preflight CORS en rutas definidas, antes que 404/401. Sin token.
  app.options('/votos', noContent);
  app.options('/votos/export', noContent); // se implementa en el bloque 4; preflight válido
  app.options('/votos/:dni', noContent);

  // ---- POST /votos (registro) ----
  app.post('/votos', requireAuth, express.json({ strict: true }), async (req, res) => {
    const body = req.body;

    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      badRequest(res);
      return;
    }

    const rawDni = body.dni;
    if (typeof rawDni !== 'string') {
      badRequest(res);
      return;
    }

    const dni = normalizeDni(rawDni);
    if (dni === '') {
      badRequest(res);
      return;
    }

    const hora = clock().toISOString();
    const result = await votesStore.add(dni, hora);

    if (!result.created) {
      res.status(409).json({ error: 'Already voted' });
      return;
    }

    res.status(201).json({ dni: result.dni, hora: result.hora });
  });

  // ---- GET /votos/export (bloque 4) ----
  // Se registra ANTES que `GET /votos/:dni`. CSV `dni,hora`, auth, no modifica votos.
  app.get('/votos/export', requireAuth, (req, res) => {
    const csv = serializeVotosCsv(votesStore.all());
    const filename = buildExportFilename(clock());

    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  });

  // ---- GET /votos/<dni> (estado) ----
  app.get('/votos/:dni', requireAuth, (req, res) => {
    const dni = normalizeDni(req.params.dni);
    if (dni === '') {
      notFound(res);
      return;
    }

    const record = votesStore.get(dni);
    if (record) {
      res.status(200).json({ haVotado: true, hora: record.hora ?? null });
      return;
    }

    res.status(200).json({ haVotado: false, hora: null });
  });

  // Rutas no definidas -> 404 sin token.
  app.use((req, res) => {
    notFound(res);
  });

  // Cuerpo que no es JSON válido en POST /votos -> 400; resto, error normal.
  app.use((err, req, res, next) => {
    if (err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large' || err.name === 'SyntaxError')) {
      badRequest(res);
      return;
    }
    next(err);
  });

  return app;
}

module.exports = { createVotosApp };
