// Normalización de DNI compartida con el contrato de las APIs:
// `trim()` + mayúsculas antes de comparar, almacenar o buscar.
export function normalizeDni(value) {
  return String(value ?? '').trim().toUpperCase();
}
