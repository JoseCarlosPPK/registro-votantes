'use strict';

import { normalizeDni } from './dni.js';
import {
  ApiError,
  NetworkError,
  getCensoByDni,
  getVoto,
  postVoto,
  exportarVotos,
} from './api.js';
import {
  getCensoToken,
  setCensoToken,
  getVotosToken,
  setVotosToken,
} from './tokens.js';

const config = globalThis.window?.APP_CONFIG ?? {};
const CENSO_API_URL = String(config.censoApiUrl ?? '').replace(/\/+$/, '');
const VOTES_API_URL = String(config.votesApiUrl ?? '').replace(/\/+$/, '');

const els = {
  form: document.getElementById('form-busqueda'),
  dni: document.getElementById('dni'),
  buscar: document.getElementById('btn-buscar'),
  estado: document.getElementById('estado'),
  resultados: document.getElementById('resultados'),
  tokenCenso: document.getElementById('token-censo'),
  tokenVotos: document.getElementById('token-votos'),
  guardarTokens: document.getElementById('guardar-tokens'),
  configEstado: document.getElementById('config-estado'),
  exportar: document.getElementById('btn-exportar'),
  exportEstado: document.getElementById('export-estado'),
};

let personaActual = null;
let estadoActual = null;

function setEstado(message, kind = 'info') {
  els.estado.textContent = message;
  els.estado.dataset.kind = kind;
}

function setExportEstado(message, kind = 'info') {
  els.exportEstado.textContent = message;
  els.exportEstado.dataset.kind = kind;
}

function limpiarResultados() {
  els.resultados.replaceChildren();
}

function elemento(tag, { className, text } = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderPersona(persona, estado) {
  const card = elemento('article', { className: 'ficha' });
  card.appendChild(elemento('h3', { text: `${persona.nombre ?? ''} ${persona.apellidos ?? ''}`.trim() || 'Votante' }));

  const lista = elemento('dl', { className: 'datos' });
  const filas = [
    ['DNI', persona.dni ?? ''],
    ['Nombre', persona.nombre ?? ''],
    ['Apellidos', persona.apellidos ?? ''],
    ['Dirección', persona.direccion ?? ''],
    ['Fecha de nacimiento', persona.fechaNacimiento ?? ''],
  ];
  for (const [etiqueta, valor] of filas) {
    lista.appendChild(elemento('dt', { text: etiqueta }));
    lista.appendChild(elemento('dd', { text: valor }));
  }
  card.appendChild(lista);

  // Estado de voto
  const estadoLinea = elemento('p', { className: 'estado-voto' });
  if (estado?.haVotado) {
    estadoLinea.textContent = `Ya ha votado: ${estado.hora ?? ''}`.trim();
    estadoLinea.dataset.kind = 'ok';
  } else {
    estadoLinea.textContent = 'No ha votado todavía.';
    estadoLinea.dataset.kind = 'info';
  }
  card.appendChild(estadoLinea);

  // Acción de registrar (solo si no ha votado)
  if (!estado?.haVotado) {
    const btn = elemento('button', { text: 'Registrar voto' });
    btn.type = 'button';
    btn.id = 'btn-registrar';
    btn.addEventListener('click', () => registrarVoto(persona.dni));
    card.appendChild(btn);
  }

  return card;
}

function renderCoincidencias(personas, estadoPorDni) {
  limpiarResultados();

  if (personas.length === 1) {
    const persona = personas[0];
    const estado = estadoPorDni?.get(persona.dni) ?? null;
    els.resultados.appendChild(renderPersona(persona, estado));
    return;
  }

  const aviso = elemento('p', {
    className: 'aviso aviso-error',
    text: 'El censo contiene datos inconsistentes: varias personas con el mismo DNI. No se permite continuar.',
  });
  els.resultados.appendChild(aviso);

  const lista = elemento('ul', { className: 'lista-personas' });
  for (const persona of personas) {
    const item = elemento('li');
    item.textContent = `${persona.dni ?? ''} — ${persona.nombre ?? ''} ${persona.apellidos ?? ''}`.trim();
    lista.appendChild(item);
  }
  els.resultados.appendChild(lista);
}

async function consultarEstadoVoto(dniNormalizado) {
  const token = getVotosToken().trim();
  if (token === '' || VOTES_API_URL === '') return null;
  try {
    return await getVoto(VOTES_API_URL, dniNormalizado, token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setEstado('Token de votos ausente o incorrecto (401). Actualízalo en «Configuración de acceso».', 'error');
    }
    return null;
  }
}

async function buscar(event) {
  event?.preventDefault();

  const dniOriginal = els.dni.value ?? '';
  const dni = normalizeDni(dniOriginal);

  limpiarResultados();
  personaActual = null;
  estadoActual = null;

  if (dni === '') {
    setEstado('El DNI es obligatorio. Introduce un DNI y vuelve a intentarlo.', 'error');
    els.dni.focus();
    return;
  }

  const token = getCensoToken().trim();
  if (token === '') {
    setEstado('Configura el token del censo para poder consultar.', 'error');
    return;
  }
  if (CENSO_API_URL === '') {
    setEstado('Falta `censoApiUrl` en config.js.', 'error');
    return;
  }

  const previoBuscar = els.buscar.disabled;
  els.buscar.disabled = true;
  els.form.setAttribute('aria-busy', 'true');
  setEstado('Buscando…', 'loading');

  try {
    const data = await getCensoByDni(CENSO_API_URL, dni, token);
    const personas = Array.isArray(data?.personas) ? data.personas : [];

    if (personas.length === 0) {
      limpiarResultados();
      setEstado(`El DNI ${dni} no está en el censo.`, 'error');
      return;
    }

    // Consultar estado de voto para cada coincidencia (si hay token de votos).
    const estadoPorDni = new Map();
    for (const persona of personas) {
      const estado = await consultarEstadoVoto(normalizeDni(persona.dni));
      if (estado) estadoPorDni.set(persona.dni, estado);
    }

    if (personas.length === 1) {
      personaActual = personas[0];
      estadoActual = estadoPorDni.get(personaActual.dni) ?? null;
    }

    renderCoincidencias(personas, estadoPorDni);

    if (personas.length > 1) {
      setEstado(`Varias coincidencias (${personas.length}); no se permite registrar.`, 'error');
    } else {
      setEstado(`Votante encontrado: ${dni}.`, 'ok');
    }
  } catch (error) {
    limpiarResultados();
    if (error instanceof ApiError && error.status === 401) {
      setEstado('Token del censo ausente o incorrecto (401). Actualízalo en «Configuración de acceso».', 'error');
    } else if (error instanceof ApiError && error.status === 404) {
      setEstado('No se encontró el recurso del censo (404). Comprueba `censoApiUrl`.', 'error');
    } else if (error instanceof ApiError && error.status === 501) {
      setEstado('Consulta no soportada por el censo (501).', 'error');
    } else if (error instanceof NetworkError) {
      setEstado('No se pudo contactar con la API del censo (error de red o CORS).', 'error');
    } else {
      setEstado('No se pudo completar la búsqueda. Inténtalo de nuevo.', 'error');
    }
  } finally {
    els.buscar.disabled = previoBuscar;
    els.form.setAttribute('aria-busy', 'false');
  }
}

async function registrarVoto(dniOriginal) {
  const dni = normalizeDni(dniOriginal);
  const token = getVotosToken().trim();

  if (token === '') {
    setEstado('Configura el token de votos para poder registrar.', 'error');
    return;
  }
  if (VOTES_API_URL === '') {
    setEstado('Falta `votesApiUrl` en config.js.', 'error');
    return;
  }

  const btn = document.getElementById('btn-registrar');
  if (btn) btn.disabled = true;
  setEstado('Registrando voto…', 'loading');

  try {
    const resultado = await postVoto(VOTES_API_URL, dni, token);
    estadoActual = { haVotado: true, hora: resultado.hora };
    personaActual = personaActual ?? { dni };
    limpiarResultados();
    els.resultados.appendChild(renderPersona(personaActual, estadoActual));
    setEstado(`Voto registrado a las ${resultado.hora}.`, 'ok');
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      // Conservar hora original consultando estado.
      const estado = await consultarEstadoVoto(dni);
      if (estado?.haVotado) {
        estadoActual = estado;
        if (personaActual) {
          limpiarResultados();
          els.resultados.appendChild(renderPersona(personaActual, estadoActual));
        }
      }
      setEstado('Esa persona ya había votado.', 'error');
    } else if (error instanceof ApiError && error.status === 401) {
      setEstado('Token de votos ausente o incorrecto (401). Actualízalo en «Configuración de acceso».', 'error');
    } else if (error instanceof ApiError && error.status === 404) {
      setEstado('No se encontró el recurso de votos (404). Comprueba `votesApiUrl`.', 'error');
    } else if (error instanceof NetworkError) {
      setEstado('No se pudo contactar con la API de votos (error de red o CORS).', 'error');
    } else {
      setEstado('No se pudo registrar el voto. Inténtalo de nuevo.', 'error');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function exportar() {
  const token = getVotosToken().trim();
  if (token === '') {
    setExportEstado('Configura el token de votos para exportar.', 'error');
    return;
  }
  if (VOTES_API_URL === '') {
    setExportEstado('Falta `votesApiUrl` en config.js.', 'error');
    return;
  }

  els.exportar.disabled = true;
  setExportEstado('Generando CSV…', 'loading');

  try {
    const { blob, filename } = await exportarVotos(VOTES_API_URL, token);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportEstado(`Descargado: ${filename}.`, 'ok');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setExportEstado('Token de votos ausente o incorrecto (401). Actualízalo en «Configuración de acceso».', 'error');
    } else if (error instanceof ApiError && error.status === 404) {
      setExportEstado('No se encontró el recurso de exportación (404). Comprueba `votesApiUrl`.', 'error');
    } else if (error instanceof NetworkError) {
      setExportEstado('No se pudo contactar con la API de votos (error de red o CORS).', 'error');
    } else {
      setExportEstado('No se pudo exportar. Inténtalo de nuevo.', 'error');
    }
  } finally {
    els.exportar.disabled = false;
  }
}

function cargarTokensEnFormulario() {
  els.tokenCenso.value = getCensoToken();
  els.tokenVotos.value = getVotosToken();
}

function guardarTokens() {
  setCensoToken(els.tokenCenso.value.trim());
  setVotosToken(els.tokenVotos.value.trim());
  els.configEstado.textContent = 'Tokens guardados en esta pestaña.';
}

els.tokenCenso.addEventListener('input', () => setCensoToken(els.tokenCenso.value.trim()));
els.tokenVotos.addEventListener('input', () => setVotosToken(els.tokenVotos.value.trim()));
els.form.addEventListener('submit', buscar);
els.guardarTokens.addEventListener('click', guardarTokens);
els.exportar.addEventListener('click', exportar);

cargarTokensEnFormulario();