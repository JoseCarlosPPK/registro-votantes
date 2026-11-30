'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { startApp, request, TEST_TOKEN } = require('../helpers');

test('la API de votos arranca en un puerto efímero y responde JSON', async (t) => {
  const app = await startApp({ token: TEST_TOKEN });
  t.after(() => app.close());

  const response = await request(app.baseUrl, '/');

  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await response.json(), { error: 'Not found' });
});

test('la API de votos no sirve los archivos estáticos del frontend', async (t) => {
  const app = await startApp({ token: TEST_TOKEN });
  t.after(() => app.close());

  for (const pathname of ['/index.html', '/styles.css', '/app.js', '/config.js']) {
    const response = await request(app.baseUrl, pathname);
    assert.equal(response.status, 404, `${pathname} no debe servirse desde la API`);
    assert.match(response.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await response.json(), { error: 'Not found' });
  }
});
