'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { buildExportFilename, EXPORT_TIME_ZONE } = require('../../export-filename');

test('zona horaria Europe/Madrid', () => {
  assert.equal(EXPORT_TIME_ZONE, 'Europe/Madrid');
});

test('nombre votaciones_DD_MM_AAAA.csv para el 27/11/2026', () => {
  // instante a mediodía UTC -> 27 nov 2026 en Madrid
  assert.equal(buildExportFilename(new Date('2026-11-27T12:00:00.000Z')), 'votaciones_27_11_2026.csv');
});

test('día/mes/año con dos dígitos y cuatro', () => {
  assert.equal(buildExportFilename(new Date('2026-01-05T12:00:00.000Z')), 'votaciones_05_01_2026.csv');
});

test('las 00:30 locales (Europe/Madrid) no usan la fecha UTC', () => {
  // UTC = 2026-11-26T23:30Z -> Europe/Madrid = 2026-11-27T00:30 local
  const instant = new Date('2026-11-26T23:30:00.000Z');

  assert.equal(instant.toISOString().slice(0, 10), '2026-11-26', 'la fecha UTC es el día anterior');
  assert.equal(buildExportFilename(instant), 'votaciones_27_11_2026.csv', 'se usa la fecha local');
});

test('las 00:30 locales tras medianoche no restan un día', () => {
  // Europe/Madrid = 2026-11-28T00:30 local (CET UTC+1) -> 2026-11-27T23:30Z UTC
  const instant = new Date('2026-11-27T23:30:00.000Z');
  assert.equal(buildExportFilename(instant), 'votaciones_28_11_2026.csv');
});

test('reloj inyectable: acepta Date o string ISO', () => {
  assert.equal(buildExportFilename('2026-11-27T12:00:00.000Z'), 'votaciones_27_11_2026.csv');
});
