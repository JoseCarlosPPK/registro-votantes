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

Cambia esos valores según el despliegue. No contiene secretos: los tokens se introducen en la interfaz, se guardan en `sessionStorage` y se envían solo en la cabecera `Authorization`.

## Publicación

Sirve esta carpeta con el servidor web estático que use el despliegue y define `FRONTEND_ORIGIN` en ambas APIs con el origen exacto desde el que se publica. Si el servidor aplica una política CSP, incluye las URL de las APIs en `connect-src`.
