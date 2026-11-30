'use strict';

import { normalizeDni } from './dni.js';
import { ApiError, NetworkError, getCensoByDni } from './api.js';
import {
  getCensoToken,
  setCensoToken,
  getVotosToken,
  setVotosToken,
} from './tokens.js';

const config = globalThis.window?.APP_CONFIG ?? {};
const CENSO_API_URL = String(config.censoApiUrl ?? '').replace(/\/+$/, '');
// `votesApiUrl` se conserva del contrato de config.js; se usará en el bloque de votos.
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
};

function setEstado(message, kind = 'info') {
  els.estado.textContent = message;
  els.estado.dataset.kind = kind;
}

function limpiarResultados() {
  els.resultados.replaceChildren();
}

// Construye nodos con textContent: nunca se inyecta HTML de la API.
function elemento(tag, { className, text } = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderPersona(persona) {
  const card = elemento('article', { className: 'ficha' });
  const titulo = elemento('h3', { text: `${persona.nombre ?? ''} ${persona.apellidos ?? ''}`.trim() || 'Votante' });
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

  card.appendChild(titulo);
  card.appendChild(lista);
  return card;
}

function renderCoincidencias(personas) {
  limpiarResultados();

  if (personas.length === 1) {
    els.resultados.appendChild(renderPersona(personas[0]));
    return;
  }

  // Más de una coincidencia con el mismo DNI: datos inconsistentes del censo.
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

async function buscar(event) {
  event?.preventDefault();

  const dniOriginal = els.dni.value ?? '';
  const dni = normalizeDni(dniOriginal);

  limpiarResultados();

  // Búsqueda vacía: no se realiza la consulta (spec "Búsqueda vacía").
  if (dni === '') {
    setEstado('El DNI es obligatorio. Introduce un DNI y vuelve a intentarlo.', 'error');
    els.dni.focus();
    return;
  }

  const token = getCensoToken().trim();
  // Sin token válido la acción muestra un aviso y no se ejecuta.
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

    renderCoincidencias(personas);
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
    } else if (error instanceof NetworkError) {
      setEstado('No se pudo contactar con la API del censo (error de red o CORS).', 'error');
    } else if (error instanceof ApiError && error.status === 501) {
      setEstado('Consulta no soportada por el censo (501).', 'error');
    } else {
      setEstado('No se pudo completar la búsqueda. Inténtalo de nuevo.', 'error');
    }
  } finally {
    els.buscar.disabled = previoBuscar;
    els.form.setAttribute('aria-busy', 'false');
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

// Persistencia en sessionStorage al escribir, sin usar localStorage ni la URL.
els.tokenCenso.addEventListener('input', () => setCensoToken(els.tokenCenso.value.trim()));
els.tokenVotos.addEventListener('input', () => setVotosToken(els.tokenVotos.value.trim()));

els.form.addEventListener('submit', buscar);
els.guardarTokens.addEventListener('click', guardarTokens);

// `Enter` en el campo DNI envía el formulario (comportamiento nativo) → buscar.
cargarTokensEnFormulario();

// `VOTES_API_URL` se referencia para no romper el contrato; no se usa en este bloque.
void VOTES_API_URL;
