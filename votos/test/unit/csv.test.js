'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { serializeVotosCsv, splitIsoHora } = require('../../csv');

test('CSV vacío produce solo la cabecera DNI,fecha,hora,minuto,segundo', () => {
  assert.equal(serializeVotosCsv([]), 'DNI,fecha,hora,minuto,segundo\n');
});

test('splitIsoHora divide la marca temporal ISO UTC en fecha/hora/minuto/segundo', () => {
  assert.deepEqual(splitIsoHora('2026-11-27T09:15:30.000Z'), {
    fecha: '27-11-2026',
    hora: '09',
    minuto: '15',
    segundo: '30',
  });
});

test('una fila por voto, orden por marca temporal ascendente, independientemente del orden de entrada', () => {
  const votos = [
    { dni: 'BBBBBBBBX', hora: '2026-11-27T09:15:30.000Z' },
    { dni: 'AAAAAAAAX', hora: '2026-11-27T09:15:29.000Z' },
    { dni: 'CCCCCCCCX', hora: '2026-11-27T09:15:31.000Z' },
  ];

  const csv = serializeVotosCsv(votos);
  assert.equal(
    csv,
    'DNI,fecha,hora,minuto,segundo\n' +
      'AAAAAAAAX,27-11-2026,09,15,29\n' +
      'BBBBBBBBX,27-11-2026,09,15,30\n' +
      'CCCCCCCCX,27-11-2026,09,15,31\n',
  );
});

test('orden estable por hora con ISO y segundos iguales', () => {
  const csv = serializeVotosCsv([
    { dni: 'A', hora: '2026-11-27T09:15:30.000Z' },
    { dni: 'B', hora: '2026-11-27T09:15:30.000Z' },
  ]);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], 'A,27-11-2026,09,15,30');
  assert.equal(lines[2], 'B,27-11-2026,09,15,30');
});

test('escapado RFC 4180: comas, comillas y saltos de línea', () => {
  const csv = serializeVotosCsv([
    { dni: 'a,b', hora: '2026-11-27T09:15:30.000Z' },
    { dni: 'dice "hola"', hora: '2026-11-27T09:15:31.000Z' },
    { dni: 'linea1\nlinea2', hora: '2026-11-27T09:15:32.000Z' },
    { dni: 'ret\r\nsalto', hora: '2026-11-27T09:15:33.000Z' },
  ]);

  assert.ok(csv.startsWith('DNI,fecha,hora,minuto,segundo\n'));
  assert.ok(csv.includes('"a,b",27-11-2026,09,15,30'));
  assert.ok(csv.includes('"dice ""hola""",27-11-2026,09,15,31'));
  assert.ok(csv.includes('"linea1\nlinea2",27-11-2026,09,15,32'));
  assert.ok(csv.includes('"ret\r\nsalto",27-11-2026,09,15,33'));
});

test('valores nulos se exportan como cadena vacía', () => {
  const csv = serializeVotosCsv([{ dni: null, hora: undefined }]);
  assert.equal(csv, 'DNI,fecha,hora,minuto,segundo\n,,,,\n');
});

test('marca temporal inválida produce campos vacíos', () => {
  const csv = serializeVotosCsv([{ dni: 'X', hora: 'no-es-fecha' }]);
  assert.equal(csv, 'DNI,fecha,hora,minuto,segundo\nX,,,,\n');
});