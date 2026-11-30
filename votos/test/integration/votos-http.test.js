'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const { startApp, request, withTempDir, fixedClock, TEST_ORIGIN, TEST_TOKEN } = require('../helpers');

const HORA_FIJA = '2026-11-27T09:15:30.000Z';

async function startVotos(t, { clock, initial } = {}) {
  const { dir, cleanup } = await withTempDir('votos-http-');
  t.after(cleanup);
  const dataPath = path.join(dir, 'votos.json');
  if (initial !== undefined) {
    await fs.writeFile(dataPath, JSON.stringify(initial), 'utf8');
  }
  const app = await startApp({
    token: TEST_TOKEN,
    dataPath,
    ...(clock ? { clock } : {}),
  });
  t.after(() => app.close());
  return { app, dataPath };
}

function postJson(app, body, { token = TEST_TOKEN } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token !== undefined) headers.Authorization = `Bearer ${token}`;
  return request(app.baseUrl, '/votos', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
}

// ---------- 3.2 POST /votos ----------

test('POST /votos registra el voto y responde 201 con dni normalizado e hora ISO 8601 UTC del reloj del servidor', async (t) => {
  const { app } = await startVotos(t, { clock: fixedClock(HORA_FIJA) });

  const response = await postJson(app, { dni: ' 12345678z ' });
  assert.equal(response.status, 201);

  const body = await response.json();
  assert.equal(body.dni, '12345678Z', 'DNI normalizado');
  assert.equal(body.hora, HORA_FIJA, 'hora procede del reloj del servidor');
  assert.ok(!Number.isNaN(Date.parse(body.hora)));
  assert.match(body.hora, /Z$/, 'ISO 8601 UTC');
});

test('POST /votos no consulta el censo y registra un DNI no presente en censo.json', async (t) => {
  const { app } = await startVotos(t, { clock: fixedClock(HORA_FIJA) });

  const response = await postJson(app, { dni: '99999999Q' });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { dni: '99999999Q', hora: HORA_FIJA });
});

test('POST /votos normaliza el DNI al almacenar (espacios exteriores + mayúsculas)', async (t) => {
  const { app, dataPath } = await startVotos(t, { clock: fixedClock(HORA_FIJA) });

  await postJson(app, { dni: '  87654321x ' });

  const raw = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  assert.ok(raw['87654321X'], 'clave normalizada');
  assert.equal(raw['87654321X'].dni, '87654321X');

  const estado = await request(app.baseUrl, '/votos/ 87654321X ', { token: TEST_TOKEN });
  assert.equal((await estado.json()).haVotado, true);
});

test('POST /votos con cuerpo inválido responde 400 Bad Request y no registra', async (t) => {
  const { app } = await startVotos(t, { clock: fixedClock(HORA_FIJA) });

  const invalidos = [{}, { dni: '' }, { dni: '   ' }, { dni: 12345678 }, { dni: null }, { otro: 'x' }];

  for (const caso of invalidos) {
    const response = await postJson(app, caso);
    assert.equal(response.status, 400, `cuerpo ${JSON.stringify(caso)}`);
    assert.deepEqual(await response.json(), { error: 'Bad Request' });
  }
});

test('POST /votos con JSON malformado responde 400 Bad Request', async (t) => {
  const { app } = await startVotos(t);

  const response = await request(app.baseUrl, '/votos', {
    method: 'POST',
    token: TEST_TOKEN,
    headers: { 'Content-Type': 'application/json' },
    body: '{ "dni": "12345678Z", ',
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Bad Request' });
});

test('POST /votos con JSON válido que no es objeto responde 400', async (t) => {
  const { app } = await startVotos(t);

  for (const body of ['null', '"texto"', '123', '[]', 'true']) {
    const response = await request(app.baseUrl, '/votos', {
      method: 'POST',
      token: TEST_TOKEN,
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(response.status, 400, `body=${body}`);
  }
});

test('POST /votos sin token o con token incorrecto responde 401 y no registra', async (t) => {
  const { app, dataPath } = await startVotos(t, { clock: fixedClock(HORA_FIJA) });

  const sinToken = await request(app.baseUrl, '/votos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dni: '12345678Z' }),
  });
  assert.equal(sinToken.status, 401);
  assert.deepEqual(await sinToken.json(), { error: 'Unauthorized' });

  const tokenMalo = await postJson(app, { dni: '12345678Z' }, { token: 'token-incorrecto' });
  assert.equal(tokenMalo.status, 401);

  await assert.rejects(() => fs.readFile(dataPath, 'utf8'), { code: 'ENOENT' }, 'no se registra nada');
});

test('POST /votos duplicado responde 409 Already voted y conserva la hora original', async (t) => {
  const { app } = await startVotos(t, { clock: fixedClock(HORA_FIJA) });

  const first = await postJson(app, { dni: '12345678Z' });
  assert.equal(first.status, 201);

  const second = await postJson(app, { dni: ' 12345678z ' });
  assert.equal(second.status, 409);
  assert.deepEqual(await second.json(), { error: 'Already voted' });

  const estado = await request(app.baseUrl, '/votos/12345678Z', { token: TEST_TOKEN });
  assert.equal((await estado.json()).hora, HORA_FIJA, 'no se modifica la hora original');
});

test('concurrencia: dos POST /votos simultáneos del mismo DNI -> un 201 y un 409, archivo válido', async (t) => {
  const { app, dataPath } = await startVotos(t, { clock: fixedClock(HORA_FIJA) });

  const [a, b] = await Promise.all([
    postJson(app, { dni: '12345678Z' }),
    postJson(app, { dni: '12345678Z' }),
  ]);

  assert.deepEqual([a.status, b.status].sort(), [201, 409]);

  const raw = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  assert.equal(Object.keys(raw).length, 1);
});

// ---------- 3.3 GET /votos/<dni> ----------

test('GET /votos/<dni> devuelve haVotado true + hora para DNI registrado', async (t) => {
  const { app } = await startVotos(t, { initial: { '12345678Z': { dni: '12345678Z', hora: HORA_FIJA } } });

  const response = await request(app.baseUrl, '/votos/12345678Z', { token: TEST_TOKEN });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { haVotado: true, hora: HORA_FIJA });
});

test('GET /votos/<dni> devuelve 200 haVotado false hora null para no votante (aunque no esté en el censo)', async (t) => {
  const { app } = await startVotos(t);

  const response = await request(app.baseUrl, '/votos/99999999Q', { token: TEST_TOKEN });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { haVotado: false, hora: null });
});

test('GET /votos/<dni> normaliza el DNI (espacios + minúscula)', async (t) => {
  const { app } = await startVotos(t, { initial: { '12345678Z': { dni: '12345678Z', hora: HORA_FIJA } } });

  const response = await request(app.baseUrl, `/votos/${encodeURIComponent(' 12345678z ')}`, { token: TEST_TOKEN });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { haVotado: true, hora: HORA_FIJA });
});

test('GET /votos/<dni> sin token o con token incorrecto responde 401', async (t) => {
  const { app } = await startVotos(t);

  const sinToken = await request(app.baseUrl, '/votos/12345678Z');
  assert.equal(sinToken.status, 401);
  assert.deepEqual(await sinToken.json(), { error: 'Unauthorized' });

  const tokenMalo = await request(app.baseUrl, '/votos/12345678Z', { token: 'x' });
  assert.equal(tokenMalo.status, 401);
});

// ---------- 3.5 CORS + rutas no soportadas ----------

test('preflight OPTIONS /votos y /votos/<dni> -> 204 sin token con CORS', async (t) => {
  const { app } = await startVotos(t);

  for (const pathname of ['/votos', '/votos/12345678Z']) {
    const response = await request(app.baseUrl, pathname, {
      method: 'OPTIONS',
      headers: {
        Origin: TEST_ORIGIN,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Authorization, Content-Type',
      },
    });

    assert.equal(response.status, 204, pathname);
    assert.equal(response.headers.get('access-control-allow-origin'), TEST_ORIGIN);
    assert.match(response.headers.get('access-control-allow-methods') || '', /GET/);
    assert.match(response.headers.get('access-control-allow-methods') || '', /POST/);
    assert.match(response.headers.get('access-control-allow-headers') || '', /authorization/i);
    assert.match(response.headers.get('access-control-allow-headers') || '', /content-type/i);
    assert.equal(await response.text(), '');
  }
});

test('origen no permitido no concede acceso CORS', async (t) => {
  const { app } = await startVotos(t);

  const response = await request(app.baseUrl, '/votos/12345678Z', {
    token: TEST_TOKEN,
    headers: { Origin: 'http://evil.example' },
  });
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('rutas no definidas responden 404 sin token; GET /votos sin DNI 404', async (t) => {
  const { app } = await startVotos(t);

  const casos = [
    ['/desconocida', {}],
    ['/votos', {}],
    ['/votos/', {}],
    ['/votos/12345678Z/extra', {}],
    ['/votos/12345678Z', { method: 'DELETE' }],
    ['/votos', { method: 'PUT' }],
    ['/votos', { method: 'PUT', token: TEST_TOKEN }],
    ['/desconocida', { token: TEST_TOKEN }],
  ];

  for (const [pathname, options] of casos) {
    const response = await request(app.baseUrl, pathname, options);
    assert.equal(response.status, 404, `${options.method || 'GET'} ${pathname}`);
    assert.deepEqual(await response.json(), { error: 'Not found' });
  }
});

test('CORS aplica a respuestas de votos con Origin del frontend', async (t) => {
  const { app } = await startVotos(t);
  const response = await request(app.baseUrl, '/votos/12345678Z', { token: TEST_TOKEN, headers: { Origin: TEST_ORIGIN } });
  assert.equal(response.headers.get('access-control-allow-origin'), TEST_ORIGIN);
});
