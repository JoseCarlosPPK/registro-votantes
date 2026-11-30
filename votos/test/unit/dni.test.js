'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { normalizeDni } = require('../../dni');

test('normalizeDni recorta espacios exteriores y pasa a mayúsculas', () => {
  assert.equal(normalizeDni('  12345678z  '), '12345678Z');
  assert.equal(normalizeDni('12345678Z'), '12345678Z');
  assert.equal(normalizeDni('\t87654321x\n'), '87654321X');
});

test('normalizeDni trata vacío y valores no-string como cadena vacía', () => {
  assert.equal(normalizeDni(''), '');
  assert.equal(normalizeDni('   '), '');
  assert.equal(normalizeDni(null), '');
  assert.equal(normalizeDni(undefined), '');
});
