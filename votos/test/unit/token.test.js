'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { generateToken, safeEqual, extractBearerToken, isAuthorized } = require('../../token');

test('genera tokens base64url distintos en cada llamada', () => {
  const first = generateToken();
  const second = generateToken();

  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.match(second, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
});

test('safeEqual acepta solo cadenas idénticas', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('abc', 'abcd'), false);
  assert.equal(safeEqual('abc', null), false);
});

test('extractBearerToken lee la cabecera Authorization', () => {
  const request = (header) => ({ get: () => header });

  assert.equal(extractBearerToken(request('Bearer token-123')), 'token-123');
  assert.equal(extractBearerToken(request('bearer token-123')), 'token-123');
  assert.equal(extractBearerToken(request(undefined)), null);
  assert.equal(extractBearerToken(request('Basic token-123')), null);
});

test('isAuthorized compara el token esperado', () => {
  const request = (header) => ({ get: () => header });

  assert.equal(isAuthorized(request('Bearer esperado'), 'esperado'), true);
  assert.equal(isAuthorized(request('Bearer otro'), 'esperado'), false);
  assert.equal(isAuthorized(request(undefined), 'esperado'), false);
});
