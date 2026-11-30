// Peticiones a las APIs. Los tokens solo viajan en la cabecera `Authorization`.
export class ApiError extends Error {
  constructor(status, body, message) {
    super(message ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export class NetworkError extends Error {
  constructor(cause) {
    super('No se pudo contactar con la API (error de red o CORS).');
    this.name = 'NetworkError';
    this.cause = cause;
  }
}

export async function apiRequest(url, { method = 'GET', token, headers = {}, body, signal } = {}) {
  const requestHeaders = { ...headers };
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(url, { method, headers: requestHeaders, body, signal });
  } catch (cause) {
    // fetch rechaza ante error de red o porque el navegador bloquea por CORS.
    throw new NetworkError(cause);
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, data);
  }

  return data;
}

// `GET {censoApiUrl}/censo?dni=...`. El DNI ya debe venir normalizado.
export async function getCensoByDni(censoApiUrl, dni, token) {
  const base = String(censoApiUrl ?? '').replace(/\/+$/, '');
  const url = `${base}/censo?dni=${encodeURIComponent(dni)}`;
  return apiRequest(url, { token });
}

// `GET {votesApiUrl}/votos/<dni>`. El DNI ya debe venir normalizado.
export async function getVoto(votesApiUrl, dni, token) {
  const base = String(votesApiUrl ?? '').replace(/\/+$/, '');
  const url = `${base}/votos/${encodeURIComponent(dni)}`;
  return apiRequest(url, { token });
}

// `POST {votesApiUrl}/votos` con `{ "dni": <dni> }`. El DNI ya debe venir normalizado.
export async function postVoto(votesApiUrl, dni, token) {
  const base = String(votesApiUrl ?? '').replace(/\/+$/, '');
  const url = `${base}/votos`;
  return apiRequest(url, {
    method: 'POST',
    token,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dni }),
  });
}

// Extrae el nombre de archivo de `Content-Disposition: attachment; filename="..."`.
export function filenameFromContentDisposition(header) {
  if (typeof header !== 'string' || header === '') return null;
  const match = /filename\*?=(?:UTF-8''|")?([^";]+)"?/i.exec(header);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return match[1].trim();
  }
}

// `GET {votesApiUrl}/votos/export`. Descarga el CSV. Devuelve `{ blob, filename }`.
export async function exportarVotos(votesApiUrl, token) {
  const base = String(votesApiUrl ?? '').replace(/\/+$/, '');
  const url = `${base}/votos/export`;

  let response;
  try {
    response = await fetch(url, { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
  } catch (cause) {
    throw new NetworkError(cause);
  }

  if (!response.ok) {
    let data = null;
    const text = await response.text();
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    throw new ApiError(response.status, data);
  }

  const blob = await response.blob();
  const filename = filenameFromContentDisposition(response.headers.get('content-disposition'))
    ?? calcularNombreExportacion(new Date());

  return { blob, filename };
}

// Fallback del nombre de archivo `votaciones_DD_MM_AAAA.csv` en Europe/Madrid.
export function calcularNombreExportacion(date) {
  const instant = date instanceof Date ? date : new Date(date);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `votaciones_${get('day')}_${get('month')}_${get('year')}.csv`;
}
