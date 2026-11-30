'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { serializeVotosCsv } = require('../../csv');

test('CSV vacío produce solo la cabecera dni,hora', () => {
  assert.equal(serializeVotosCsv([]), 'dni,hora\n');
});

test('una fila por voto, orden por hora ascendente, independientemente del orden de entrada', () => {
  const votos = [
    { dni: 'BBBBBBBBX', hora: '2026-11-27T09:15:30.000Z' },
    { dni: 'AAAAAAAAX', hora: '2026-11-27T09:15:29.000Z' },
    { dni: 'CCCCCCCCX', hora: '2026-11-27T09:15:31.000Z' },
  ];

  const csv = serializeVotosCsv(votos);
  assert.equal(
    csv,
    'dni,hora\n' +
      'AAAAAAAAX,2026-11-27T09:15:29.000Z\n' +
      'BBBBBBBBX,2026-11-27T09:15:30.000Z\n' +
      'CCCCCCCCX,2026-11-27T09:15:31.000Z\n',
  );
});

test('orden estable por hora con ISO y segundos iguales', () => {
  const csv = serializeVotosCsv([
    { dni: 'A', hora: '2026-11-27T09:15:30.000Z' },
    { dni: 'B', hora: '2026-11-27T09:15:30.000Z' },
  ]);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], 'A,2026-11-27T09:15:30.000Z');
  assert.equal(lines[2], 'B,2026-11-27T09:15:30.000Z');
});

test('escapado RFC 4180: comas, comillas y saltos de línea', () => {
  const csv = serializeVotosCsv([
    { dni: 'a,b', hora: '2026-11-27T09:15:30.000Z' },
    { dni: 'dice "hola"', hora: '2026-11-27T09:15:31.000Z' },
    { dni: 'linea1\nlinea2', hora: '2026-11-27T09:15:32.000Z' },
    { dni: 'ret\r\nsalto', hora: '2026-11-27T09:15:33.000Z' },
  ]);

  assert.ok(csv.startsWith('dni,hora\n'));
  assert.ok(csv.includes('"a,b",2026-11-27T09:15:30.000Z'));
  assert.ok(csv.includes('"dice ""hola""",2026-11-27T09:15:31.000Z'));
  assert.ok(csv.includes('"linea1\nlinea2",2026-11-27T09:15:32.000Z'));
  assert.ok(csv.includes('"ret\r\nsalto",2026-11-27T09:15:33.000Z'));
});

test('valores nulos se exportan como cadena vacía', () => {
  const csv = serializeVotosCsv([{ dni: null, hora: undefined }]);
  assert.equal(csv, 'dni,hora\n,\n');
});
