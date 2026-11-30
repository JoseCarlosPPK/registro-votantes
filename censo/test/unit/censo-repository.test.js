'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const { normalizeDni, createCensoRepository } = require('../../repository');
const { withTempDir } = require('../helpers');

const PERSONAS = [
  {
    dni: '12345678Z',
    nombre: 'Ana',
    apellidos: 'Pérez Gómez',
    direccion: 'Calle Mayor 1',
    fechaNacimiento: '14-05-1990',
  },
  {
    dni: '87654321X',
    nombre: 'Luis',
    apellidos: 'Martín Ruiz',
    direccion: 'Avenida del Sol 22',
    fechaNacimiento: '02-11-1985',
  },
  {
    dni: '00000000T',
    nombre: 'Carmen',
    apellidos: 'Sanz López',
    direccion: 'Plaza Nueva 3',
    fechaNacimiento: '30-01-2000',
  },
];

const WRITE_METHOD_NAMES = [
  'save',
  'write',
  'insert',
  'update',
  'delete',
  'remove',
  'add',
  'create',
  'set',
  'persist',
];

async function withFixture(people, run) {
  const temp = await withTempDir('censo-repository-');
  try {
    const dataPath = path.join(temp.dir, 'censo.json');
    await fs.writeFile(dataPath, JSON.stringify(people, null, 2), 'utf8');
    return await run({ dataPath, dir: temp.dir });
  } finally {
    await temp.cleanup();
  }
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

test('normalizeDni recorta espacios exteriores y pasa a mayúsculas', () => {
  assert.equal(normalizeDni('  12345678z  '), '12345678Z');
  assert.equal(normalizeDni('12345678Z'), '12345678Z');
  assert.equal(normalizeDni('\t87654321x\n'), '87654321X');
  assert.equal(normalizeDni(null), '');
  assert.equal(normalizeDni(undefined), '');
  assert.equal(normalizeDni(''), '');
});

test('findByDni devuelve la persona con coincidencia exacta de DNI', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    const resultado = repository.findByDni('12345678Z');

    assert.deepEqual(resultado, [PERSONAS[0]]);
    assert.equal(resultado.length, 1);
  });
});

test('findByDni encuentra el DNI aunque tenga espacios exteriores', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    assert.deepEqual(repository.findByDni('  12345678Z  '), [PERSONAS[0]]);
    assert.deepEqual(repository.findByDni('\t87654321X\n'), [PERSONAS[1]]);
  });
});

test('findByDni encuentra el DNI aunque la letra final esté en minúscula', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    assert.deepEqual(repository.findByDni('12345678z'), [PERSONAS[0]]);
    assert.deepEqual(repository.findByDni(' 87654321x '), [PERSONAS[1]]);
  });
});

test('findByDni compara también el DNI almacenado normalizado', async () => {
  const personasNormalizables = [
    {
      dni: ' 12345678z ',
      nombre: 'Ana',
      apellidos: 'Pérez Gómez',
      direccion: 'Calle Mayor 1',
      fechaNacimiento: '14-05-1990',
    },
  ];

  await withFixture(personasNormalizables, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    assert.deepEqual(repository.findByDni('12345678Z'), personasNormalizables);
  });
});

test('findByDni devuelve un array vacío si el DNI no existe', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    assert.deepEqual(repository.findByDni('99999999Q'), []);
    assert.deepEqual(repository.findByDni('1234567Z'), []);
    assert.deepEqual(repository.findByDni(' 99999999q '), []);
  });
});

test('findByDni devuelve un array vacío si el DNI está vacío', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    assert.deepEqual(repository.findByDni(''), []);
    assert.deepEqual(repository.findByDni('   '), []);
    assert.deepEqual(repository.findByDni(null), []);
    assert.deepEqual(repository.findByDni(undefined), []);
  });
});

test('un DNI parecido pero distinto no produce coincidencias parciales', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    assert.deepEqual(repository.findByDni('12345678'), []);
    assert.deepEqual(repository.findByDni('12345678ZZ'), []);
    assert.deepEqual(repository.findByDni('1234'), []);
  });
});

test('createCensoRepository lanza un error con la ruta si el archivo no existe', async () => {
  const temp = await withTempDir('censo-repository-');
  try {
    const dataPath = path.join(temp.dir, 'no-existe.json');

    assert.throws(
      () => createCensoRepository({ dataPath }),
      (error) => {
        assert.ok(error instanceof Error);
        assert.ok(
          error.message.includes(dataPath),
          `El mensaje del error debe incluir la ruta: ${error.message}`,
        );
        return true;
      },
    );
  } finally {
    await temp.cleanup();
  }
});

test('createCensoRepository lanza un error si el JSON está corrupto', async () => {
  const temp = await withTempDir('censo-repository-');
  try {
    const dataPath = path.join(temp.dir, 'censo.json');
    await fs.writeFile(dataPath, '{ "dni": "12345678Z", ', 'utf8');

    assert.throws(
      () => createCensoRepository({ dataPath }),
      (error) => {
        assert.ok(error instanceof Error);
        assert.ok(
          error.message.includes(dataPath),
          `El mensaje del error debe incluir la ruta: ${error.message}`,
        );
        return true;
      },
    );
  } finally {
    await temp.cleanup();
  }
});

test('el repositorio es de solo lectura y no modifica el archivo tras varias búsquedas', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const antes = await fs.readFile(dataPath, 'utf8');
    const hashAntes = sha256(antes);

    const repository = createCensoRepository({ dataPath });

    repository.findByDni('12345678Z');
    repository.findByDni('  87654321x  ');
    repository.findByDni('99999999Q');
    repository.findByDni('');
    repository.findByDni('00000000T');

    const despues = await fs.readFile(dataPath, 'utf8');

    assert.equal(despues, antes);
    assert.equal(sha256(despues), hashAntes);
  });
});

test('el repositorio no expone métodos de escritura', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    assert.equal(typeof repository.findByDni, 'function');
    for (const nombre of WRITE_METHOD_NAMES) {
      assert.notEqual(
        typeof repository[nombre],
        'function',
        `El repositorio no debe exponer el método de escritura "${nombre}"`,
      );
    }
  });
});

test('el repositorio lee los datos una sola vez al crearse', async () => {
  await withFixture(PERSONAS, async ({ dataPath }) => {
    const repository = createCensoRepository({ dataPath });

    await fs.writeFile(dataPath, JSON.stringify([], null, 2), 'utf8');

    assert.deepEqual(repository.findByDni('12345678Z'), [PERSONAS[0]]);
  });
});
