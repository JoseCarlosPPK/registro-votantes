// Tokens en `sessionStorage` (no `localStorage`, no URL, no HTML).
// Si el almacenamiento no está disponible, se degrada a memoria de sesión de la página.
const CENSO_KEY = 'mesa-electoral.censo-token';
const VOTOS_KEY = 'mesa-electoral.votos-token';

const memory = new Map();

function read(key) {
  try {
    const value = globalThis.sessionStorage?.getItem(key);
    if (value !== null && value !== undefined) {
      return value;
    }
  } catch {
    // sessionStorage puede no estar disponible (modo privado, etc.)
  }
  return memory.get(key) ?? '';
}

function write(key, value) {
  const text = String(value ?? '');
  memory.set(key, text);
  try {
    globalThis.sessionStorage?.setItem(key, text);
  } catch {
    // se mantiene solo en memoria
  }
}

export function getCensoToken() {
  return read(CENSO_KEY);
}

export function setCensoToken(value) {
  write(CENSO_KEY, value);
}

export function getVotosToken() {
  return read(VOTOS_KEY);
}

export function setVotosToken(value) {
  write(VOTOS_KEY, value);
}
