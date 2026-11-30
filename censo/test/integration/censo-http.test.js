'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, writeFile, rm } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const { startApp, request, TEST_ORIGIN, TEST_TOKEN } = require('../helpers');
const { createCensoRepository } = require('../../repository');

const PERSONA_ANA = {
  dni: '12345678Z',
  nombre: 'Ana',
  apellidos: 'García Pérez',
  direccion: 'Calle Mayor 1',
  fechaNacimiento: '1990-01-15',
};

const PERSONA_LUIS = {
  dni: '87654321X',
  nombre: 'Luis',
  apellidos: 'Martínez Ruiz',
  direccion: 'Avenida Sur 2',
  fechaNacimiento: '1985-06-30',
};

const PERSONAS_CENSO = [PERSONA_ANA, PERSONA_LUIS];

const CAMPOS_PERSONA = ['apellidos', 'direccion', 'dni', 'fechaNacimiento', 'nombre'];

async function startCensoFixture(t, personas = PERSONAS_CENSO) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'censo-http-'));
  const dataPath = path.join(dir, 'censo.json');
  await writeFile(dataPath, JSON.stringify(personas), 'utf8');

  const repository = createCensoRepository({ dataPath });
  const app = await startApp({ token: TEST_TOKEN, repository });

  t.after(async () => {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  });

  return app;
}

test('GET /censo?dni= con un DNI existente devuelve 200 con total 1 y la persona', async (t) => {
  const app = await startCensoFixture(t);

  const response = await request(app.baseUrl, '/censo?dni=12345678Z', { token: TEST_TOKEN });

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);

  const body = await response.json();
  assert.deepEqual(body, { total: 1, personas: [PERSONA_ANA] });
  assert.equal(typeof body.total, 'number');

  const [persona] = body.personas;
  assert.deepEqual(Object.keys(persona).sort(), CAMPOS_PERSONA);
  assert.match(persona.fechaNacimiento, /^\d{4}-\d{2}-\d{2}$/);
});

test('GET /censo?dni= con un DNI inexistente devuelve 200 con total 0 y personas vacío', async (t) => {
  const app = await startCensoFixture(t);

  const response = await request(app.baseUrl, '/censo?dni=00000000X', { token: TEST_TOKEN });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { total: 0, personas: [] });
});

test('la consulta normaliza espacios exteriores y letra minúscula del DNI', async (t) => {
  const app = await startCensoFixture(t);

  for (const dni of [' 12345678Z', '12345678z', ' 12345678z ']) {
    const pathname = `/censo?dni=${encodeURIComponent(dni)}`;
    const response = await request(app.baseUrl, pathname, { token: TEST_TOKEN });

    assert.equal(response.status, 200, `dni consultado: ${JSON.stringify(dni)}`);
    assert.deepEqual(
      await response.json(),
      { total: 1, personas: [PERSONA_ANA] },
      `dni consultado: ${JSON.stringify(dni)}`,
    );
  }
});

test('GET /censo?dni= sin token o con token incorrecto devuelve 401 sin datos del censo', async (t) => {
  const app = await startCensoFixture(t);

  const sinToken = await request(app.baseUrl, '/censo?dni=12345678Z');
  assert.equal(sinToken.status, 401);
  const cuerpoSinToken = await sinToken.text();
  assert.deepEqual(JSON.parse(cuerpoSinToken), { error: 'Unauthorized' });

  const tokenIncorrecto = await request(app.baseUrl, '/censo?dni=12345678Z', {
    token: 'token-incorrecto',
  });
  assert.equal(tokenIncorrecto.status, 401);
  const cuerpoTokenIncorrecto = await tokenIncorrecto.text();
  assert.deepEqual(JSON.parse(cuerpoTokenIncorrecto), { error: 'Unauthorized' });

  for (const body of [cuerpoSinToken, cuerpoTokenIncorrecto]) {
    assert.equal(body.includes(PERSONA_ANA.nombre), false);
    assert.equal(body.includes(PERSONA_ANA.dni), false);
  }
});

test('GET /censo sin un dni válido o con parámetros adicionales devuelve 501', async (t) => {
  const app = await startCensoFixture(t);

  const casos = [
    { pathname: '/censo', token: TEST_TOKEN },
    { pathname: '/censo', token: undefined },
    { pathname: '/censo', token: 'token-incorrecto' },
    { pathname: '/censo?dni=', token: TEST_TOKEN },
    { pathname: '/censo?dni=%20%20', token: TEST_TOKEN },
    { pathname: '/censo?otra_cosa=valor', token: TEST_TOKEN },
    { pathname: '/censo?dni=12345678Z&otra_cosa=valor', token: TEST_TOKEN },
  ];

  for (const { pathname, token } of casos) {
    const response = await request(app.baseUrl, pathname, { token });

    assert.equal(response.status, 501, `petición: ${pathname} (token: ${token ?? 'ausente'})`);
    assert.deepEqual(
      await response.json(),
      { error: 'Not implemented' },
      `petición: ${pathname} (token: ${token ?? 'ausente'})`,
    );
  }
});

test('rutas distintas de /censo y métodos distintos de GET devuelven 404', async (t) => {
  const app = await startCensoFixture(t);

  const casos = [
    { pathname: '/desconocida', options: { token: TEST_TOKEN } },
    { pathname: '/censo/12345678Z', options: { token: TEST_TOKEN } },
    { pathname: '/censo?dni=12345678Z', options: { method: 'POST', token: TEST_TOKEN } },
    { pathname: '/censo?dni=12345678Z', options: { method: 'PUT', token: TEST_TOKEN } },
    { pathname: '/desconocida', options: {} },
  ];

  for (const { pathname, options } of casos) {
    const response = await request(app.baseUrl, pathname, options);
    const descripcion = `${options.method || 'GET'} ${pathname}`;

    assert.equal(response.status, 404, descripcion);
    assert.deepEqual(await response.json(), { error: 'Not found' }, descripcion);
  }
});

test('el preflight OPTIONS /censo devuelve 204 con CORS y sin exigir token', async (t) => {
  const app = await startCensoFixture(t);

  const response = await request(app.baseUrl, '/censo', {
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

test('las respuestas no incluyen el token generado', async (t) => {
  const app = await startCensoFixture(t);

  const peticiones = [
    ['/censo?dni=12345678Z', { token: TEST_TOKEN }],
    ['/censo?dni=12345678Z', {}],
    ['/censo', { token: TEST_TOKEN }],
    ['/desconocida', { token: TEST_TOKEN }],
    [
      '/censo',
      {
        method: 'OPTIONS',
        headers: {
          Origin: TEST_ORIGIN,
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Authorization',
        },
      },
    ],
  ];

  for (const [pathname, options] of peticiones) {
    const response = await request(app.baseUrl, pathname, options);
    const body = await response.text();

    assert.equal(body.includes(TEST_TOKEN), false, `cuerpo de ${pathname}`);
    for (const [, value] of response.headers) {
      assert.equal(value.includes(TEST_TOKEN), false, `cabecera de ${pathname}`);
    }
  }
});
