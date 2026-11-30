# Frontend estático

Interfaz de apoyo a la mesa electoral. Son archivos estáticos (HTML, CSS y JavaScript sin framework) que se publican con un servidor web externo; no los sirve ninguna API Express del repositorio.

## Configuración

`config.js` define las URL base de ambas APIs:

```js
window.APP_CONFIG = {
  censoApiUrl: 'http://localhost:4001',
  votesApiUrl: 'http://localhost:4000',
};
```

Cambia esos valores según el despliegue. No contiene secretos: los tokens se introducen en la interfaz, se guardan en `sessionStorage` y se envían solo en la cabecera `Authorization`. El formato exacto es `window.APP_CONFIG = { censoApiUrl: string, votesApiUrl: string }`; no hay tokens en `config.js`. `config.js` se carga como script clásico antes del módulo `app.js`; cambiar las URLs y recargar redirige las peticiones sin tocar el resto del código.

## Estructura

- `index.html` — estructura accesible: panel de configuración plegable, formulario de búsqueda, `aria-live`, `<label>`, foco visible, botones deshabilitados durante las peticiones.
- `styles.css` — estilos sin framework.
- `config.js` — URLs base de las APIs.
- `app.js` — cableado de la interfaz (módulo nativo).
- `dni.js` — `normalizeDni` (`trim()` + mayúsculas).
- `api.js` — `fetch`, `Authorization: Bearer`, errores `ApiError`/`NetworkError`, `getCensoByDni`.
- `tokens.js` — tokens en `sessionStorage`, degradación a memoria; nunca `localStorage`, nunca en URL/HTML.

## Tokens y acceso

Panel «Configuración de acceso» con dos campos. Copia los tokens que imprime cada API al arrancar. Sin token válido las acciones muestran un aviso y no se ejecutan; un `401` pide actualizar el token. Los tokens solo se envían en `Authorization`.

## Búsqueda por DNI

`GET {censoApiUrl}/censo?dni=...`, envío por `Enter` o botón, estado de carga, normalización, mensajes diferenciados: DNI vacío (no consulta), `401`, `404`, `501`, error de red/CORS, no está en el censo, y varias coincidencias (censo inconsistente).

## Publicación

Sirve esta carpeta con el servidor web estático que use el despliegue y define `FRONTEND_ORIGIN` en ambas APIs con el origen exacto desde el que se publica. Si el servidor aplica una política CSP, incluye las URL de las APIs en `connect-src`.
