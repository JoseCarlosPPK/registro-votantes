# API del censo

Simulación local del endpoint del censo municipal para consultar votantes por DNI. Es un paquete Node.js independiente: no comparte código, configuración, datos ni `node_modules` con la API de votos ni con el frontend.

La simulación es prescindible: puede sustituirse por cualquier endpoint que devuelva el mismo contrato y solo hay que cambiar `censoApiUrl` en `frontend/config.js`.

> [!NOTE]
> Los datos del DNI y asociados son **inventados** para simular un censo real.

## Requisitos

- Node.js 22 o superior.
- npm 10 o superior.

## Instalación

```bash
cd censo
npm install
```

## Configuración

Copia el archivo de ejemplo y ajusta los valores:

```bash
cp .env.example .env
```

| Variable          | Obligatoria | Valor por defecto | Descripción                                                                           |
| ----------------- | ----------- | ----------------- | ------------------------------------------------------------------------------------- |
| `CENSO_PORT`      | No          | `4001`            | Puerto HTTP de la API.                                                                |
| `FRONTEND_ORIGIN` | Sí          | —                 | Origen exacto del frontend (por ejemplo, `http://localhost:8080`). Determina el CORS. |

`FRONTEND_ORIGIN` no tiene valor por defecto: si falta o no es una URL `http`/`https` válida, el arranque termina con un error descriptivo y código distinto de cero. Los puertos deben ser enteros entre 1 y 65535.

Los tokens **no** se configuran por entorno. Cada arranque genera un token nuevo.

## Arranque

```bash
npm start        # arranque normal
npm run dev      # arranque con recarga automática (node --watch)
```

Al arrancar, la API imprime una sola vez el token por consola:

```text
[censo] API escuchando en http://localhost:4001
Censo API token: <token>
```

Copia ese token en el panel de configuración de la interfaz. Como el token se genera en cada arranque, tras reiniciar la API hay que copiar el nuevo token en la interfaz; si se envía uno antiguo, la API responde `401` y la interfaz pide actualizarlo.

También se puede arrancar junto con la API de votos desde la raíz del repositorio con `make dev` (requiere que ambos paquetes tengan sus dependencias instaladas).

## CORS

La API solo concede CORS al origen indicado en `FRONTEND_ORIGIN`. El origen debe coincidir exactamente con el que usa el navegador (esquema, host y puerto). Los métodos permitidos son `GET, POST, OPTIONS` y las cabeceras `Authorization, Content-Type`; el preflight `OPTIONS` responde `204` sin exigir token.

## Pruebas

```bash
npm test               # unitarias + integración
npm run test:unit
npm run test:integration
```

Las pruebas arrancan la app en un puerto efímero y usan directorios temporales; nunca escriben en `data/`.

## Documentación de la API

El contrato detallado de `GET /censo?dni=...` está en [`docs/censo-api.md`](docs/censo-api.md).

## Publicación del frontend

`frontend/` son archivos estáticos (HTML, CSS y JavaScript). No los sirve esta API ni ningún proceso Express del repositorio: se publican con el servidor web estático del despliegue, cuya configuración queda fuera del repositorio.

- Ajusta `frontend/config.js` con las URL base reales de ambas APIs:

   ```js
   window.APP_CONFIG = {
      censoApiUrl: 'http://localhost:4001',
      votesApiUrl: 'http://localhost:4000',
   }
   ```

- Define `FRONTEND_ORIGIN` en esta API con el origen exacto desde el que se publica `frontend/`.
- Si el servidor web aplica una política CSP, incluye las URL de ambas APIs en `connect-src`.

## 🟡 CommonJS en vez de ES Modules

> 🟡 **Advertencia**: este paquete usa **CommonJS** (`require`/`module.exports`) en lugar
> de **ES Modules** (`import`/`export`). Es una elección deliberada para mantener el
> ejemplo simple y compatible con el flujo actual, pero unificar todo el proyecto en ES
> Modules sería una mejora recomendada (consistencia con `frontend/`, tree-shaking y mejor
> soporte de herramientas modernas).
