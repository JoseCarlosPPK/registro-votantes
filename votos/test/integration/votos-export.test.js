'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const { startApp, request, withTempDir, fixedClock, TEST_ORIGIN, TEST_TOKEN } = require('../helpers');

const T0 = '2026-11-27T09:15:29.000Z';
const T1 = '2026-11-27T09:15:30.000Z';
const T2 = '2026-11-27T09:15:31.000Z';

async function startVotos(t, { initial, clock } = {}) {
  const { dir, cleanup } = await withTempDir('votos-export-');
  t.after(cleanup);
  const dataPath = path.join(dir, 'votos.json');
  if (initial !== undefined) {
    await fs.writeFile(dataPath, JSON.stringify(initial), 'utf8');
  }
  const app = await startApp({ token: TEST_TOKEN, dataPath, ...(clock ? { clock } : {}) });
  t.after(() => app.close());
  return app;
}

test('GET /votos/export sin token responde 401 y no descarga CSV', async (t) => {
  const app = await startVotos(t, { initial: { '12345678Z': { dni: '12345678Z', hora: T1 } } });

  const response = await request(app.baseUrl, '/votos/export');
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: 'Unauthorized' });

  const tokenMalo = await request(app.baseUrl, '/votos/export', { token: 'x' });
  assert.equal(tokenMalo.status, 401);
  assert.equal(response.headers.get('content-type')?.includes('text/csv'), false);
});

test('GET /votos/export se resuelve como exportación, no como DNI "export"', async (t) => {
  const app = await startVotos(t, { initial: { '12345678Z': { dni: '12345678Z', hora: T1 } } });

  const response = await request(app.baseUrl, '/votos/export', { token: TEST_TOKEN });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') || '', /text\/csv/);
  const body = await response.text();
  assert.ok(body.startsWith('DNI,fecha,hora,minuto,segundo'), 'no es una consulta de estado haVotado');
  assert.ok(!body.includes('haVotado'));
  assert.ok(body.includes('12345678Z,27-11-2026,09,15,30'));
});

test('GET /votos/export con votos registrados descarga CSV con cabecera dni,hora orden por hora ascendente', async (t) => {
  const app = await startVotos(t, {
    initial: {
      'BBBBBBBBX': { dni: 'BBBBBBBBX', hora: T1 },
      'AAAAAAAAX': { dni: 'AAAAAAAAX', hora: T0 },
      'CCCCCCCCX': { dni: 'CCCCCCCCX', hora: T2 },
    },
  });

  const response = await request(app.baseUrl, '/votos/export', { token: TEST_TOKEN });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/csv; charset=utf-8');

  const body = await response.text();
  assert.equal(
    body,
    'DNI,fecha,hora,minuto,segundo\n' +
      'AAAAAAAAX,27-11-2026,09,15,29\n' +
      'BBBBBBBBX,27-11-2026,09,15,30\n' +
      'CCCCCCCCX,27-11-2026,09,15,31\n',
  );
});

test('GET /votos/export sin votos descarga CSV válido solo con cabecera', async (t) => {
  const app = await startVotos(t);

  const response = await request(app.baseUrl, '/votos/export', { token: TEST_TOKEN });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'DNI,fecha,hora,minuto,segundo\n');
});

test('Content-Disposition attachment con nombre votaciones_DD_MM_AAAA.csv en Europe/Madrid', async (t) => {
  // 2026-11-26T23:30Z -> 2026-11-27T00:30 local (Madrid) -> votaciones_27_11_2026.csv
  const app = await startVotos(t, { initial: { '12345678Z': { dni: '12345678Z', hora: T1 } }, clock: fixedClock('2026-11-26T23:30:00.000Z') });

  const response = await request(app.baseUrl, '/votos/export', { token: TEST_TOKEN });
  const disposition = response.headers.get('content-disposition') || '';

  assert.match(disposition, /^attachment/);
  assert.ok(disposition.includes('filename="votaciones_27_11_2026.csv"'), disposition);
});

test('preflight CORS OPTIONS /votos/export responde 204 sin token', async (t) => {
  const app = await startVotos(t);

  const response = await request(app.baseUrl, '/votos/export', {
    method: 'OPTIONS',
    headers: {
      Origin: TEST_ORIGIN,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'Authorization',
    },
  });

  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), TEST_ORIGIN);
  assert.match(response.headers.get('access-control-allow-methods') || '', /GET/);
  assert.match(response.headers.get('access-control-allow-headers') || '', /authorization/i);
  assert.equal(await response.text(), '');
});

test('la exportación no registra ni modifica votos', async (t) => {
  const { dir, cleanup } = await withTempDir('votos-export-ro-');
  t.after(cleanup);
  const dataPath = path.join(dir, 'votos.json');
  await fs.writeFile(dataPath, JSON.stringify({ '12345678Z': { dni: '12345678Z', hora: T1 } }), 'utf8');
  const before = await fs.readFile(dataPath, 'utf8');

  const app = await startApp({ token: TEST_TOKEN, dataPath });
  t.after(() => app.close());

  await request(app.baseUrl, '/votos/export', { token: TEST_TOKEN });
  await request(app.baseUrl, '/votos/export', { token: TEST_TOKEN });

  assert.equal(await fs.readFile(dataPath, 'utf8'), before);
});
