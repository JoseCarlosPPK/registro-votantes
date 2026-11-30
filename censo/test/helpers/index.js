'use strict';

const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const { createCensoApp } = require('../../app');

const TEST_ORIGIN = 'http://localhost:8080';
const TEST_TOKEN = 'test-token-censo';

async function startApp(options = {}) {
  const app = createCensoApp({ frontendOrigin: TEST_ORIGIN, ...options });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  const { port } = server.address();

  return {
    server,
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

async function request(baseUrl, pathname, { method = 'GET', token, headers = {}, body } = {}) {
  const requestHeaders = { ...headers };
  if (token !== undefined) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  return fetch(`${baseUrl}${pathname}`, {
    method,
    headers: requestHeaders,
    body,
  });
}

async function withTempDir(prefix = 'censo-test-') {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  return {
    dir,
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}

function fixedClock(isoString) {
  const fixed = new Date(isoString);
  return () => new Date(fixed.getTime());
}

module.exports = {
  TEST_ORIGIN,
  TEST_TOKEN,
  startApp,
  request,
  withTempDir,
  fixedClock,
};
