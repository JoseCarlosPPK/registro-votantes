'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const { createVotosStore } = require('../../store');
const { withTempDir } = require('../helpers');

const HORA = '2026-11-27T09:15:30.000Z';

async function tmpDataPath(t, initial) {
  const { dir, cleanup } = await withTempDir('votos-store-');
  t.after(cleanup);
  const dataPath = path.join(dir, 'votos.json');
  if (initial !== undefined) {
    await fs.writeFile(dataPath, typeof initial === 'string' ? initial : JSON.stringify(initial), 'utf8');
  }
  return { dir, dataPath };
}

test('arranca con objeto vacío si votos.json no existe', async (t) => {
  const { dataPath } = await tmpDataPath(t);
  const store = createVotosStore({ dataPath });

  assert.deepEqual(store.all(), []);
  assert.equal(store.has('12345678Z'), false);
  assert.equal(store.get('12345678Z'), null);
});

test('el JSON corrupto hace fallar el arranque con un mensaje claro y no sobrescribe', async (t) => {
  const { dataPath } = await tmpDataPath(t, '{ "12345678Z": ');
  const before = await fs.readFile(dataPath, 'utf8');

  assert.throws(
    () => createVotosStore({ dataPath }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error.message.includes(dataPath), `mensaje incluye la ruta: ${error.message}`);
      return true;
    },
  );

  assert.equal(await fs.readFile(dataPath, 'utf8'), before, 'no se sobrescribe el archivo corrupto');
});

test('un JSON válido que no es un objeto indexado falla', async (t) => {
  const { dataPath } = await tmpDataPath(t, '[]');
  assert.throws(() => createVotosStore({ dataPath }));
});

test('carga votos existentes indexados por DNI normalizado', async (t) => {
  const { dataPath } = await tmpDataPath(t, { '12345678Z': { dni: '12345678Z', hora: HORA } });
  const store = createVotosStore({ dataPath });

  assert.equal(store.has('12345678Z'), true);
  assert.deepEqual(store.get('12345678Z'), { dni: '12345678Z', hora: HORA });
});

test('persiste de forma atómica (temp + rename) y recarga tras releer el módulo', async (t) => {
  const { dir, dataPath } = await tmpDataPath(t);

  const store = createVotosStore({ dataPath });
  const res = await store.add('12345678Z', HORA);
  assert.deepEqual(res, { created: true, dni: '12345678Z', hora: HORA });

  // objeto indexado por DNI
  const raw = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  assert.deepEqual(raw, { '12345678Z': { dni: '12345678Z', hora: HORA } });

  // sin archivos temporales sobrantes
  const entries = await fs.readdir(dir);
  assert.equal(entries.filter((name) => name.endsWith('.tmp')).length, 0);

  // recargar una instancia nueva sobre el mismo archivo
  const reloaded = createVotosStore({ dataPath });
  assert.equal(reloaded.has('12345678Z'), true);
  assert.deepEqual(reloaded.get('12345678Z'), { dni: '12345678Z', hora: HORA });
});

test('no hay duplicados: add sobre un DNI existente no crea segundo registro ni cambia la hora', async (t) => {
  const { dataPath } = await tmpDataPath(t);
  const store = createVotosStore({ dataPath });

  await store.add('12345678Z', HORA);
  const second = await store.add('12345678Z', '2026-11-27T10:00:00.000Z');

  assert.equal(second.created, false);
  assert.equal(second.hora, HORA, 'se conserva la hora del primer registro');

  const raw = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  assert.equal(Object.keys(raw).length, 1);
  assert.equal(raw['12345678Z'].hora, HORA);
});

test('concurrencia: dos add simultáneos del mismo DNI producen un created y uno no, archivo válido', async (t) => {
  const { dataPath } = await tmpDataPath(t);
  const store = createVotosStore({ dataPath });

  const [a, b] = await Promise.all([
    store.add('12345678Z', HORA),
    store.add('12345678Z', '2026-11-27T09:15:30.500Z'),
  ]);

  assert.equal([a.created, b.created].filter(Boolean).length, 1, 'exactamente un created');

  const raw = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  assert.equal(Object.keys(raw).length, 1);
  assert.ok(raw['12345678Z']);
});
