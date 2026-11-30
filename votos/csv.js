'use strict';

// Serializador CSV (RFC 4180) para la exportación de participación.
// Columnas `dni,hora`, una fila por voto, ordenadas por hora ascendente, UTF-8 sin BOM.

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

function serializeVotosCsv(votes) {
  const rows = (Array.isArray(votes) ? votes : [])
    .filter((vote) => vote !== null && typeof vote === 'object')
    .map((vote) => ({ dni: String(vote.dni ?? ''), hora: String(vote.hora ?? '') }))
    .sort((a, b) => compareHoraAsc(a.hora, b.hora) || (a.dni < b.dni ? -1 : a.dni > b.dni ? 1 : 0));

  const lines = ['dni,hora'];
  for (const row of rows) {
    lines.push(`${csvCell(row.dni)},${csvCell(row.hora)}`);
  }

  return `${lines.join('\n')}\n`;
}

module.exports = { serializeVotosCsv, csvCell };
