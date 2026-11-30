'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { loadConfig } = require('../../config');

test('carga la configuración completa', () => {
  assert.deepEqual(
    loadConfig({ CENSO_PORT: '4101', FRONTEND_ORIGIN: 'https://mesa.example' }),
    { port: 4101, frontendOrigin: 'https://mesa.example' },
  );
});

test('usa el puerto 4001 por defecto', () => {
  assert.equal(loadConfig({ FRONTEND_ORIGIN: 'http://localhost:8080' }).port, 4001);
});

test('normaliza el origen del frontend', () => {
  assert.equal(
    loadConfig({ FRONTEND_ORIGIN: 'http://localhost:8080/' }).frontendOrigin,
    'http://localhost:8080',
  );
});

test('falla si falta FRONTEND_ORIGIN', () => {
  assert.throws(() => loadConfig({}), /FRONTEND_ORIGIN/);
});

test('falla si FRONTEND_ORIGIN está vacío', () => {
  assert.throws(() => loadConfig({ FRONTEND_ORIGIN: '   ' }), /FRONTEND_ORIGIN/);
});

test('falla si FRONTEND_ORIGIN no es una URL válida', () => {
  assert.throws(() => loadConfig({ FRONTEND_ORIGIN: 'mesa.example' }), /FRONTEND_ORIGIN/);
});

test('falla si CENSO_PORT no es numérico', () => {
  assert.throws(
    () => loadConfig({ CENSO_PORT: 'abc', FRONTEND_ORIGIN: 'http://localhost:8080' }),
    /CENSO_PORT/,
  );
});

test('falla si CENSO_PORT está fuera de rango', () => {
  assert.throws(
    () => loadConfig({ CENSO_PORT: '70000', FRONTEND_ORIGIN: 'http://localhost:8080' }),
    /CENSO_PORT/,
  );
  assert.throws(
    () => loadConfig({ CENSO_PORT: '0', FRONTEND_ORIGIN: 'http://localhost:8080' }),
    /CENSO_PORT/,
  );
});
