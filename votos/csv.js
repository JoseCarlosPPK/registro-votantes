'use strict';

// Serializador CSV (RFC 4180) para la exportación de participación.
// Salida: `DNI,fecha,hora,minuto,segundo`, una fila por voto, ordenadas por la
// marca temporal del registro ascendente, UTF-8 sin BOM. La `fecha` se emite en
// `DD-MM-AAAA` y `hora/minuto/segundo` en dos dígitos, derivados de la `hora`
// ISO 8601 UTC almacenada.

function csvCell(value) {
  const text = String(value ?? '');
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function compareHoraAsc(left, right) {
  const a = Date.parse(left);
  const b = Date.parse(right);
  if (!Number.isNaN(a) && !Number.isNaN(b)) {
    return a - b;
  }
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function splitIsoHora(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { fecha: '', hora: '', minuto: '', segundo: '' };
  }
  const fecha = `${pad2(date.getUTCDate())}-${pad2(date.getUTCMonth() + 1)}-${date.getUTCFullYear()}`;
  return {
    fecha,
    hora: pad2(date.getUTCHours()),
    minuto: pad2(date.getUTCMinutes()),
    segundo: pad2(date.getUTCSeconds()),
  };
}

function serializeVotosCsv(votes) {
  const rows = (Array.isArray(votes) ? votes : [])
    .filter((vote) => vote !== null && typeof vote === 'object')
    .map((vote) => {
      const parts = splitIsoHora(vote.hora);
      return {
        dni: String(vote.dni ?? ''),
        fecha: parts.fecha,
        hora: parts.hora,
        minuto: parts.minuto,
        segundo: parts.segundo,
        _hora: String(vote.hora ?? ''),
      };
    })
    .sort((a, b) => compareHoraAsc(a._hora, b._hora) || (a.dni < b.dni ? -1 : a.dni > b.dni ? 1 : 0));

  const lines = ['DNI,fecha,hora,minuto,segundo'];
  for (const row of rows) {
    lines.push(
      `${csvCell(row.dni)},${csvCell(row.fecha)},${csvCell(row.hora)},${csvCell(row.minuto)},${csvCell(row.segundo)}`,
    );
  }

  return `${lines.join('\n')}\n`;
}

module.exports = { serializeVotosCsv, csvCell, splitIsoHora };
