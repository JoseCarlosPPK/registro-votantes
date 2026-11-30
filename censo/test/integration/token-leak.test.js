'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { startApp, request, TEST_TOKEN } = require('../helpers');

test('las respuestas de la API del censo no incluyen el token', async (t) => {
  const app = await startApp({ token: TEST_TOKEN });
  t.after(() => app.close());

  const response = await request(app.baseUrl, '/');
  const body = await response.text();

  assert.equal(body.includes(TEST_TOKEN), false);
  for (const [, value] of response.headers) {
    assert.equal(value.includes(TEST_TOKEN), false);
  }
});
