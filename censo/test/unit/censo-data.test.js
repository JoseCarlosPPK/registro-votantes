'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const DATA_PATH = path.join(__dirname, '..', '..', 'data', 'censo.json');

const REQUIRED_FIELDS = ['dni', 'nombre', 'apellidos', 'direccion', 'fechaNacimiento'];
const FECHA_PATTERN = /^\d{2}-\d{2}-\d{4}$/;
const DNI_CON_COINCIDENCIA = '12345678Z';
const DNI_SIN_COINCIDENCIA = '00000000X';

function loadCenso() {
  return require(DATA_PATH);
}

function normalizeDni(dni) {
  return dni.trim().toUpperCase();
}

function esFechaReal(valor) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(valor);
  if (!match) return false;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const anio = Number(match[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (Number.isNaN(fecha.getTime())) return false;
  // round-trip exacto para rechazar fechas inexistentes (31-02-..., etc.)
  return (
    fecha.getUTCDate() === dia &&
    fecha.getUTCMonth() + 1 === mes &&
    fecha.getUTCFullYear() === anio
  );
}

test('el archivo censo/data/censo.json existe', () => {
  assert.equal(fs.existsSync(DATA_PATH), true, `No existe ${DATA_PATH}`);
});

test('censo/data/censo.json parsea como JSON', () => {
  assert.doesNotThrow(() => loadCenso());
});

test('el censo es un array con al menos 10 personas', () => {
  const censo = loadCenso();

  assert.equal(Array.isArray(censo), true);
  assert.equal(censo.length >= 10, true, `Se esperaban al menos 10 personas y hay ${censo.length}`);
});

test('cada persona tiene los cinco campos como cadenas no vacías', () => {
  const censo = loadCenso();

  censo.forEach((persona, indice) => {
    assert.equal(
      typeof persona,
      'object',
      `La entrada ${indice} no es un objeto`,
    );
    assert.notEqual(persona, null, `La entrada ${indice} es null`);

    REQUIRED_FIELDS.forEach((campo) => {
      const valor = persona[campo];

      assert.equal(
        typeof valor,
        'string',
        `La persona ${indice} no tiene el campo "${campo}" como cadena`,
      );
      assert.notEqual(
        valor.trim(),
        '',
        `La persona ${indice} tiene el campo "${campo}" vacío`,
      );
    });
  });
});

test('cada fechaNacimiento tiene formato DD-MM-AAAA y es una fecha real', () => {
  const censo = loadCenso();

  censo.forEach((persona) => {
    const fecha = persona.fechaNacimiento;

    assert.match(
      fecha,
      FECHA_PATTERN,
      `La fecha "${fecha}" de ${persona.dni} no cumple AAAA-MM-DD`,
    );
    assert.equal(
      esFechaReal(fecha),
      true,
      `La fecha "${fecha}" de ${persona.dni} no es una fecha real`,
    );
  });
});

test('no hay DNIs duplicados al normalizar con trim() y mayúsculas', () => {
  const censo = loadCenso();
  const vistos = new Set();
  const duplicados = [];

  censo.forEach((persona) => {
    const dni = normalizeDni(persona.dni);

    if (vistos.has(dni)) {
      duplicados.push(dni);
    }

    vistos.add(dni);
  });

  assert.deepEqual(duplicados, [], `DNIs duplicados: ${duplicados.join(', ')}`);
});

test(`el censo incluye la persona con DNI ${DNI_CON_COINCIDENCIA}`, () => {
  const censo = loadCenso();
  const dnis = censo.map((persona) => normalizeDni(persona.dni));

  assert.equal(
    dnis.includes(DNI_CON_COINCIDENCIA),
    true,
    `Falta el DNI ${DNI_CON_COINCIDENCIA} usado en el escenario de coincidencia`,
  );
});

test(`el censo no incluye la persona con DNI ${DNI_SIN_COINCIDENCIA}`, () => {
  const censo = loadCenso();
  const dnis = censo.map((persona) => normalizeDni(persona.dni));

  assert.equal(
    dnis.includes(DNI_SIN_COINCIDENCIA),
    false,
    `El DNI ${DNI_SIN_COINCIDENCIA} no debe existir (escenario sin coincidencias)`,
  );
});
