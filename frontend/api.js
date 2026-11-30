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
