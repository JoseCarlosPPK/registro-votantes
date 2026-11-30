# Diseño

## Contexto

El proyecto parte de un repositorio con OpenSpec inicializado y sin código. La propuesta fija tres piezas separadas; las especificaciones fijan el comportamiento observable. Este diseño concreta la arquitectura, los contratos internos y las decisiones técnicas para implementarlo con Node.js, Express y una interfaz HTML/CSS/JS sin framework, servida como estáticos por un servidor web externo (no por Express). La implementación sigue un flujo TDD con agentes separados de tests, desarrollo y QA.

## Objetivos / No objetivos

**Objetivos:**

- Mantener tres piezas independientes: frontend estático (`frontend/`), API de votos (`votos/`) y API del censo (`censo/`), sin código compartido.
- Que cada API sea un paquete Node propio con su `npm init`, `package.json`, `package-lock.json`, `.env.example`, `README.md`, configuración, token, datos y pruebas, y se instale, arranque, pruebe y despliegue por separado.
- Servir el frontend como archivos estáticos; ningún servicio Node sirve la interfaz y el repositorio no incluye la configuración del servidor web externo.
- Mantener una única fuente de verdad para el censo (`censo/data/censo.json`, solo API del censo) y otra para los votos (`votos/data/votos.json`).
- Garantizar que un voto se registra una sola vez, con hora del servidor y persistencia entre reinicios.
- Ofrecer una interfaz operable con teclado, pensada para una mesa con alta afluencia.
- Cubrir los contratos de ambas APIs con pruebas automatizadas (unitarias y de integración/HTTP de contrato) y el flujo del frontend con verificación manual.

**No objetivos:**

- Validar el dígito de control del DNI ni autenticar personas físicas.
- Revalidar en la API de votos el DNI contra el censo.
- Gestionar varias mesas, usuarios o roles.
- Integrarse con una fuente oficial del censo en esta iteración.
- Configurar HTTPS/TLS, el servidor web estático externo o cualquier servidor concreto; el repositorio solo contiene el frontend estático y las dos APIs.
- Generar informes distintos del CSV de participación.

## Flujo de trabajo TDD con agentes

El cambio se implementa con un ciclo TDD orquestado por tres agentes aislados. El aislamiento es deliberado: el agente de desarrollo no ve los tests y el agente de tests no ve la implementación, de modo que los tests se derivan solo de las especificaciones y no de lo que el código hace.

1. **Agente de tests**: recibe las especificaciones de la tarea, incluidas las firmas de contrato definidas como requisitos en cada capacidad, y crea los tests unitarios y de integración/HTTP correspondientes. No modifica `frontend/`, `votos/` ni `censo/`. Los nombres y firmas de los contratos salen de la especificación, no de la implementación.
2. **Agente de desarrollo**: recibe las especificaciones, este diseño y las tareas, e implementa el código. No ve los tests ni la salida de QA. Su criterio es el contrato especificado.
3. **Agente de QA**: ejecuta la suite de la tarea y devuelve un mini informe **como parte de su salida** (pass/fail, tests ejecutados, motivo del fallo y salida relevante del runner). No se guarda en el repositorio ni en disco. No corrige código.
4. **Bucle de corrección**: si QA falla, su salida se reenvía al agente de desarrollo. Hay un máximo de **4 iteraciones por tarea**. Si se agota el límite, se notifica al humano con la última salida de QA y la tarea queda bloqueada.
5. **Commit**: cuando QA da pass, se crea un commit de la tarea con Conventional Commits (`feat:`, `fix:`, `doc:`, `refactor:`, `chore:`) **y signoff**: `git commit -s`, que añade `Signed-off-by:`.

Por cada bloque de tareas se crea una rama `dev_<nombre_del_bloque>`. Al terminar el bloque, si todos los tests pasan, se abre una PR a GitHub con `gh pr create`; la descripción resume lo hecho y copia la Definition of Done marcada. La PR no se abre con tests en rojo.

## Decisiones

### Tres paquetes independientes

- **Frontend estático** (`frontend/`): HTML, CSS y JavaScript. Se publica en un servidor web estático externo y se abre en el navegador. No lo sirve Express, no es un paquete npm y el repositorio no incluye configuración del servidor.
- **API del censo** (`censo/`): paquete propio con `npm init`, `censo/package.json`, puerto `4001` (`CENSO_PORT`), expone únicamente `GET /censo?dni=...`.
- **API de votos** (`votos/`): paquete propio con `npm init`, `votos/package.json`, puerto `4000` (`VOTES_PORT`), expone `/votos`, `/votos/<dni>` y `/votos/export`. No sirve estáticos.

Las dos APIs son independientes: no comparten código, configuración, tokens, `package.json`, `node_modules`, datos ni punto de entrada; cada una se puede arrancar, probar y desplegar por separado. Son **dos `npm init` distintos** (`votos/package.json` y `censo/package.json`), no un único `package.json` con dos entradas. No hay paquete raíz, `src/`, `src/shared/`, ni módulo compartido. La comunicación entre piezas es solo HTTP contra el contrato especificado.

Puede existir un `Makefile` externo en la raíz (no es un paquete npm) con una regla `dev` que lance ambos servicios por separado:

```make
.PHONY: dev
dev:
	npm --prefix votos run dev & \
	npm --prefix censo run dev & \
	wait
```

Motivo: separa el rol de "fuente externa" (censo), el de "herramienta de la mesa" (votos) y el de "presentación" (frontend). El frontend puede publicarse en cualquier servidor estático sin arrastrar Node.js. Alternativa considerada: que Express sirva el frontend; se descartó porque el frontend es estático y no queremos acoplarlo a los procesos de API.

### API del censo simulada y sustituible

- `censo/` es una simulación local del endpoint del ayuntamiento; su única dependencia es el contrato HTTP.
- El frontend solo conoce `censoApiUrl` de `frontend/config.js`. La API de votos no conoce ni consume la API del censo.
- Se puede eliminar `censo/` y sustituirlo por cualquier endpoint (mock, fichero servido, API real) que devuelva `{"total": <n>, "personas": [...]}`; solo cambia `censoApiUrl`.
- Esto mantiene la simulación como algo prescindible y evita que el frontend o la API de votos dependan de su implementación.

### Configuración

- `CENSO_PORT` (4001) y `VOTES_PORT` (4000): puertos de las APIs.
- `FRONTEND_ORIGIN`: origen público del frontend (por ejemplo, `http://localhost:8080` o `https://mesa.example`). Obligatorio, sin valor por defecto, porque determina el CORS de ambas APIs.
- Los tokens **no** se leen de variables de entorno: cada API genera uno nuevo en cada arranque (ver "Generación y visualización de tokens").
- Cada paquete tiene su propio `.env.example`, su propia configuración y su propio `.env`; el módulo de configuración de cada API lanza un error descriptivo si falta `FRONTEND_ORIGIN` o si un puerto no es válido; el punto de entrada lo captura y termina con código distinto de cero. No hay módulo de configuración compartido.
- `frontend/config.js` define `window.APP_CONFIG = { censoApiUrl, votesApiUrl }`. No contiene secretos; los tokens se introducen en la interfaz.
- Los factories de las apps aceptan un `token` inyectado para las pruebas; en producción el punto de entrada siempre genera uno nuevo.

### Generación y visualización de tokens

- Cada API genera su token al arrancar con `crypto.randomBytes(32).toString('base64url')` (256 bits de entropía, sin dependencias externas), en su propio módulo dentro de `censo/` y `votos/`, sin código compartido.
- El token se imprime una sola vez por consola, con una etiqueta clara (`Censo API token:` / `Votos API token:`), para que el operador lo copie en la interfaz.
- No se lee de variables de entorno y no se persiste en disco: al reiniciar, cambia y hay que volver a copiarlo. Esto evita tokens por defecto y secretos en el repositorio.
- Los factories `createCensoApp({ token, ... })` y `createVotosApp({ token, ... })` permiten inyectar un token fijo en tests; si no se inyecta, generan uno.
- El token nunca se registra en logs de peticiones, no se devuelve en respuestas y no aparece en la URL.

### Autenticación por token en cada API

- Ambas APIs exigen `Authorization: Bearer <token>`.
- Cada API usa el token que generó al arrancar.
- La comparación usa `crypto.timingSafeEqual` sobre buffers de igual longitud para evitar filtraciones por tiempo.
- Token ausente o incorrecto en una operación válida: `401 {"error": "Unauthorized"}`. No se registra el token en logs ni se devuelve en respuestas.
- El operador introduce ambos tokens en la interfaz; se guardan en `sessionStorage` (no en `localStorage` ni en la URL) y se envían solo en la cabecera.
- Consecuencia operativa: tras reiniciar una API, el operador debe actualizar su token en la interfaz; la interfaz muestra un aviso claro cuando recibe `401`.

### CORS en ambas APIs

- Ambas APIs habilitan CORS para `FRONTEND_ORIGIN`.
- Métodos permitidos: `GET, POST, OPTIONS`; cabeceras: `Authorization, Content-Type`.
- Las peticiones `OPTIONS` de preflight se responden con `204` y no exigen token.
- En la API del censo, el preflight de `/censo` se atiende antes que el `501`/`404`/`401`.
- En la API de votos, el preflight de `/votos`, `/votos/<dni>` y `/votos/export` se atiende antes que el `404`/`401`.
- Alternativa considerada: publicar el frontend y las APIs bajo el mismo origen con un proxy externo; no forma parte de este repositorio. En ese caso `FRONTEND_ORIGIN` es el origen común y `frontend/config.js` puede usar rutas relativas.

### Orden de rutas y precedencia de errores

**API del censo:**

1. `OPTIONS /censo` → `204` CORS, sin token.
2. Cualquier ruta distinta de `/censo` o método distinto de `GET` → `404 {"error": "Not found"}`, sin token.
3. `GET /censo` sin `dni`, con `dni` vacío o con parámetros adicionales → `501 {"error": "Not implemented"}`, sin token.
4. `GET /censo?dni=<valor>` → autenticación → `401` o `200`.

**API de votos:**

1. `OPTIONS` sobre una ruta definida → `204` CORS, sin token.
2. Cualquier ruta o método no definido → `404 {"error": "Not found"}`, sin token.
3. Operaciones definidas → autenticación → `401` o lógica de negocio.
4. `GET /votos/export` se registra antes que `GET /votos/:dni`.
5. Un cuerpo que no sea JSON válido en `POST /votos` → `400 {"error": "Bad Request"}` mediante un error handler.

### Registro sin revalidación del censo

El flujo es:

1. El frontend consulta `GET /censo?dni=...` y muestra los datos si hay coincidencia.
2. El botón de registrar envía `POST /votos` con el DNI mostrado.
3. La API de votos normaliza el DNI, comprueba duplicados en `votos/data/votos.json` y guarda la hora del servidor.
4. La API de votos no lee `censo/data/censo.json` ni llama a la API del censo. Se confía en que el frontend solo ofrece registrar personas devueltas por `/censo`.

Consecuencia: `POST /votos` no devuelve `404 DNI not found`; `GET /votos/<dni>` devuelve `200` con `haVotado: false` para cualquier DNI no registrado. Esto mantiene la API de votos desacoplada del censo y permite sustituir la fuente del censo sin tocar los votos.

Alternativa considerada: validar el DNI contra `censo.json` o contra `GET /censo`. Se descartó porque duplica la lógica, acopla el registro a la disponibilidad del censo y no aporta nada si el frontend ya filtró la búsqueda.

### Normalización y contrato de datos

- El DNI se normaliza con `trim()` y `toUpperCase()` antes de comparar, almacenar o buscar.
- El DNI es la clave única de persona en el censo: `censo/data/censo.json` no contiene DNIs duplicados.
- `censo/data/censo.json` es un array de objetos con `dni`, `nombre`, `apellidos`, `direccion` y `fechaNacimiento` (`DD-MM-AAAA`). Solo lo lee la API del censo.
- La respuesta de censo es `{"total": <n>, "personas": [...]}`; `total` cuenta coincidencias, no el tamaño del censo.
- `votos/data/votos.json` es un objeto indexado por DNI normalizado: `{"12345678Z": {"dni": "12345678Z", "hora": "2026-11-27T09:15:30.000Z"}}`.
- Se incluyen datos ficticios de ejemplo para poder probar la aplicación sin datos reales.

### Persistencia de votos

- La hora se genera con el reloj del servidor en ISO 8601 UTC (`toISOString()`), evitando ambigüedades de zona horaria.
- Cada escritura se hace de forma atómica: se escribe un archivo temporal y se renombra sobre `votos/data/votos.json`. Las escrituras se serializan con una cola en memoria para que dos registros simultáneos no se pisen.
- Al arrancar, si `votos/data/votos.json` no existe se parte de un objeto vacío; si existe pero no es JSON válido, el proceso falla con un mensaje claro en lugar de sobrescribir votos.
- Alternativa considerada: mantener los votos solo en memoria; se descartó porque la especificación exige persistencia entre reinicios.

### Exportación CSV

 - Columnas `DNI,fecha,hora,minuto,segundo`, una fila por voto, ordenadas por la marca temporal del registro ascendente.
- Separador coma y escapado RFC 4180: se entrecomilla el valor y se duplican las comillas internas cuando contiene coma, comilla, `\r` o `\n`.
- Codificación UTF-8 sin BOM; los valores exportados (DNI y hora ISO) no contienen acentos.
- El nombre se calcula en `Europe/Madrid` con `Intl.DateTimeFormat` y se formatea como `votaciones_DD_MM_AAAA.csv`. Se usa la fecha local para que una exportación a las 00:30 no lleve el día anterior.
- La descarga se sirve con `Content-Type: text/csv; charset=utf-8` y `Content-Disposition: attachment; filename="..."`. La interfaz usa el nombre de la cabecera y, si no está disponible, lo recalcula.

### Frontend estático

- `frontend/index.html`, `frontend/styles.css`, `frontend/app.js` y `frontend/config.js`.
- `config.js` define las URLs base de las APIs; se puede cambiar por despliegue sin tocar el código.
- Panel de configuración plegable con dos campos de token; sin tokens válidos las acciones muestran un aviso y no se ejecutan.
- Los tokens se copian de la salida por consola de cada API al arrancar; un `401` muestra un aviso de token caducado o incorrecto.
- Buscador por DNI con envío por `Enter`, estado de carga y mensajes diferenciados (DNI vacío, 401, 404 del censo, red/CORS).
- Ficha del votante con DNI, nombre y apellidos, dirección, fecha de nacimiento y estado de voto; el botón de registrar se deshabilita si ya votó.
- Tras registrar, se refresca el estado y se muestra la hora. La exportación se descarga con el token de votos.
- Sin framework: HTML, CSS y JavaScript módulos nativos. Los tokens nunca se interpolan en el HTML servido.
- La CSP, si el servidor web externo la aplica, debe incluir `connect-src` hacia las URLs de ambas APIs. El repositorio no incluye configuración de CSP ni del servidor.

### Servido del frontend fuera de Express

- El repositorio no incluye configuración de servidor web, ni de ningún servidor concreto.
- `frontend/` se publica con el servidor que use el despliegue; esa configuración queda fuera del repositorio.
- Express solo expone las APIs; la API de votos no sirve `frontend/` ni ningún contenido estático.
- La verificación en el repositorio se limita a comprobar que `frontend/` funciona servido por un servidor estático y que las APIs no sirven esos archivos.

### Git: ramas, commits y PR

- `main` siempre debe quedar verde; el cambio OpenSpec es la unidad de trabajo y no se implementa nada que no esté en `tasks.md`.
- Si el proyecto aún no es un repositorio Git, se inicializa en la primera tarea y se crea `main` como rama base.
- Una rama por bloque de tareas: `dev_<nombre_del_bloque>` (por ejemplo, `dev_base_proyecto`). No se trabaja directamente sobre `main`.
- Un commit por tarea, con Conventional Commits (`feat:`, `fix:`, `doc:`, `refactor:` o `chore:`) **y signoff**: `git commit -s`, que añade el trailer `Signed-off-by:`. El asunto identifica la tarea y el cuerpo resume qué se hizo y cómo se verificó.
- Cada commit debe dejar la suite de la tarea en verde; no se commitea con tests rojos.
- Al terminar el bloque, si todos los tests pasan, se abre una PR a GitHub con `gh pr create` contra `main`. La descripción incluye: resumen de lo hecho, tareas cubiertas, resultado de `npm test` en `votos/` y `censo/` y de `openspec validate --strict`, y la Definition of Done marcada.
- La PR se revisa y su fusión la realiza el responsable de la revisión (no se especifica aquí el método de fusión).
- `.gitignore` en la raíz: `node_modules/`, `.env`, `.env.*`, `!.env.example`, `votos/data/votos.json`, `coverage/`, logs. Se versionan `censo/data/censo.json`, los `.env.example`, los `package.json` y los `package-lock.json`.

### Estrategia de pruebas

- **Unitarias** (`votos/test/unit/`, `censo/test/unit/`): configuración de cada API, normalización de DNI, repositorio del censo, almacén de votos, serializador CSV, nombre del archivo, autenticación y generación de tokens.
- **Integración/HTTP de contrato** (`votos/test/integration/`, `censo/test/integration/`): cada app arranca en un puerto efímero (`0`) y se ejercita con `fetch`; cubren todos los escenarios de las specs: `200/201/204/400/401/404/409/501`, preflight CORS, cabeceras `Content-Type` y `Content-Disposition`, y cuerpos exactos.
- **Aislamiento**: directorios temporales para `votos.json`, fixtures para `censo.json`, puerto `0` y reloj inyectable; las pruebas nunca escriben en `data/`.
- **Concurrencia**: dos `POST /votos` simultáneos para el mismo DNI producen un `201` y un `409`, y `votos.json` queda válido.
- **Frontend**: verificación manual del flujo servido como estático; no hay framework e2e. Los contratos con las APIs se cubren por las pruebas de integración/HTTP de `votos/` y `censo/`.
- Los escenarios de las specs son la fuente de los casos; el agente de tests no inventa comportamiento fuera de ellas.
- `npm test` corre `test:unit` + `test:integration` dentro de cada paquete.

### Definición de terminado

- Todas las tareas de `tasks.md` del bloque están marcadas y verificadas.
- `npm test` en verde en `votos/` y `censo/`, sin pruebas omitidas, y la salida de QA de cada tarea con pass.
- `openspec validate --strict` en verde.
- Flujo manual verificado desde el frontend servido como estático por un servidor web externo, incluidos CORS y actualización de tokens tras reinicio.
- Documentación actualizada (`votos/README.md`, `censo/README.md`, `frontend/`, `votos/docs/`, `censo/docs/`).
- Sin secretos ni `votos/data/votos.json` versionados.
- PR revisada y fusionada por el responsable de la revisión.
- Cambio archivado con `openspec archive`.

## Riesgos / Compensaciones

- **Tokens en el navegador** → son introducidos por el operador y viven en `sessionStorage`; la aplicación es local, no carga contenido de terceros y, si el servidor externo aplica CSP, esta restringe los orígenes. No se registran en logs ni en la URL.
- **Token visible en la consola** → es necesario para que el operador lo copie; se imprime una sola vez al arrancar y no se escribe en archivos ni en logs de peticiones.
- **Token distinto en cada reinicio** → si una API se reinicia, el operador debe copiar el nuevo token; la interfaz detecta el `401` y pide actualizarlo.
- **CORS mal configurado** → `FRONTEND_ORIGIN` debe coincidir exactamente con el origen del frontend; se documenta y se prueba el preflight.
- **CSP bloquea las llamadas** → si el servidor externo aplica CSP, `connect-src` debe incluir las URLs de ambas APIs; se verifica al servir `frontend/`.
- **Frontend y APIs en orígenes distintos** → CORS en ambas APIs; alternativa de proxy externo, fuera del repositorio.
- **Dos procesos que arrancar** → se lanzan por separado; con `make dev` un `Makefile` externo arranca ambos sin acoplar sus paquetes; los tests arrancan cada API en un puerto efímero.
- **Escrituras concurrentes de votos** → cola de escritura y reemplazo atómico; si el proceso cae a mitad, el archivo original queda intacto.
- **Datos personales** → solo se usan datos ficticios; el repositorio no debe contener censos reales.
- **Fecha local en el nombre del CSV** → se prueba explícitamente el caso de medianoche con una hora fija inyectable.

## Plan de migración

Proyecto nuevo, sin datos ni código previos: no hay migración. El despliegue consiste en `npm install` en `votos/` y `censo/`, definir `FRONTEND_ORIGIN` y los puertos, arrancar las dos APIs por separado (o con `make dev`), copiar los tokens que imprimen por consola, publicar `frontend/` con el servidor web del despliegue (fuera del repositorio) y ajustar `frontend/config.js`. Para revertir, se detienen los procesos y se retiran los estáticos; `censo/data/censo.json` y `votos/data/votos.json` son archivos locales independientes.

## Cuestiones abiertas

Ninguna que afecte a las especificaciones, al enfoque o al desglose de tareas. La validación del dígito de control del DNI, la configuración de HTTPS/TLS y la del servidor web quedan fuera de alcance por decisión de este diseño.
