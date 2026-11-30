'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const packageRoot = path.resolve(__dirname, '../..');

test('el punto de entrada termina con código distinto de cero si falta FRONTEND_ORIGIN', () => {
  const env = { ...process.env, FRONTEND_ORIGIN: '' };
  delete env.VOTES_PORT;

  const result = spawnSync(process.execPath, ['server.js'], {
    cwd: packageRoot,
    env,
    encoding: 'utf8',
    timeout: 5000,
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /FRONTEND_ORIGIN/);
});
