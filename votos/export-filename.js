'use strict';

// Nombre de archivo `votaciones_DD_MM_AAAA.csv` con la fecha del día de exportación
// en `Europe/Madrid`. Reloj inyectable.
const EXPORT_TIME_ZONE = 'Europe/Madrid';

function buildExportFilename(date = new Date(), timeZone = EXPORT_TIME_ZONE) {
  const instant = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(instant.getTime())) {
    throw new Error(`Fecha inválida para el nombre de exportación: ${String(date)}`);
  }

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);

  const get = (type) => parts.find((part) => part.type === type)?.value;
  const dia = get('day');
  const mes = get('month');
  const anio = get('year');

  return `votaciones_${dia}_${mes}_${anio}.csv`;
}

module.exports = { buildExportFilename, EXPORT_TIME_ZONE };
