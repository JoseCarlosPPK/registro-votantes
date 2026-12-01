# Tareas

## Flujo de trabajo por tarea

Cada tarea sigue el ciclo TDD con agentes aislados:

1. **Tests**: el agente de tests lee la especificación de la tarea (incluidas las firmas de contrato definidas como requisitos) y escribe los tests unitarios y de integración/HTTP. No modifica `frontend/`, `votos/` ni `censo/`.
2. **Desarrollo**: el agente de desarrollo implementa desde las specs, el diseño y estas tareas. No ve los tests ni la salida de QA.
3. **QA**: el agente de QA ejecuta la suite y devuelve en su salida un mini informe con pass/fail, tests ejecutados, motivo y salida relevante. No se guarda en el repositorio ni en disco.
4. **Corrección**: si QA falla, su salida vuelve al agente de desarrollo. Máximo **4 iteraciones por tarea**; si se agota, se notifica al humano y la tarea queda bloqueada.
5. **Commit**: con QA en pass, un commit por tarea con `feat:`, `fix:`, `doc:`, `refactor:` o `chore:`, usando `git commit -s -m "..."` para añadir `Signed-off-by:`.

Cada bloque de tareas se trabaja en una rama `dev_<nombre_del_bloque>`. Al terminar el bloque, si toda la suite pasa, se abre una PR a GitHub con `gh pr create` contra `main`, con resumen de lo hecho y la Definition of Done marcada.

## 1. Base del proyecto

- [x] 1.1 Ejecutar **dos `npm init` separados**, uno en `votos/` y otro en `censo/`, produciendo `votos/package.json` y `censo/package.json` independientes (no un único `package.json` con dos entradas, no `package.json` raíz, no paquete compartido); añadir `express`, `cors` y `dotenv` como dependencias de cada API; añadir scripts `dev`, `start`, `test`, `test:unit` y `test:integration`. Verificar con `cd votos && npm install`, `cd censo && npm install` y comprobar que las entradas aparecen en `npm run`.
- [x] 1.2 Crear un `Makefile` externo en la raíz (no es un paquete npm) con una regla `dev` que levante ambos servicios por separado: `npm --prefix votos run dev` y `npm --prefix censo run dev` en paralelo con `wait`. No añadir `concurrently` ni `package.json` raíz. Verificar que `make dev` arranca la API de votos en `VOTES_PORT` y la API del censo en `CENSO_PORT`, cada una con su propio `node_modules`.
- [x] 1.3 Crear el módulo de configuración de cada API, que lee `CENSO_PORT` (4001 por defecto) o `VOTES_PORT` (4000 por defecto) y `FRONTEND_ORIGIN` (obligatorio, sin valor por defecto), valida los puertos y lanza un error descriptivo si falta el origen o un puerto no es válido; el punto de entrada debe capturarlo y terminar con código distinto de cero. No debe existir un módulo de configuración compartido. Verificar con pruebas de `node --test` para configuración completa e incompleta.
- [x] 1.4 Crear `.env.example` en `votos/` y `censo/` con sus variables (`VOTES_PORT`/`CENSO_PORT` y `FRONTEND_ORIGIN`) y un `README.md` por paquete con requisitos, instalación, arranque, copia de los tokens desde la consola, CORS y notas de publicación de `frontend/` como estáticos con un servidor web externo (sin incluir esa configuración en el repo); documentar `frontend/config.js`. Verificar siguiendo los READMEs desde una copia limpia.
- [x] 1.5 Crear la estructura `frontend/`, `votos/`, `censo/`, con `frontend/{index.html,styles.css,app.js,config.js}` y, en cada API, `package.json`, `data/`, `docs/` y `test/`, y exportar factories `createCensoApp` y `createVotosApp` que acepten un `token` inyectado para poder arrancarlas en puertos efímeros durante las pruebas. Verificar que `npm test` en `votos/` y `censo/` ejecuta sin errores, que ambos factories se importan, que no comparten módulos y que la API de votos no sirve estáticos.
- [x] 1.6 Inicializar el repositorio Git si no existe, crear `.gitignore` con `node_modules/`, `.env`, `.env.*`, `!.env.example`, `votos/data/votos.json`, `coverage/` y logs, y crear `AGENTS.md` y `CONTRIBUTING.md` con el flujo TDD, los roles y el aislamiento de los agentes, el bucle QA de 4 iteraciones (con salida de QA no persistida), las ramas `dev_<bloque>`, Conventional Commits **con signoff** (`git commit -s`, trailer `Signed-off-by:`), la PR con `gh` y la Definition of Done; añadir `.github/pull_request_template.md`. Verificar que `git status` no muestra secretos ni `node_modules` y que un agente nuevo puede seguir el flujo solo con esos documentos.
- [x] 1.7 Crear el harness de pruebas en cada API: `test/helpers/` con arranque de apps en puerto `0`, cliente `fetch`, directorios temporales para `votos.json` y reloj inyectable. Verificar con una prueba de humo de cada API.
- [x] 1.8 Implementar en cada API su propio generador de tokens con `crypto.randomBytes(32).toString('base64url')`, en `censo/` y `votos/` respectivamente, sin módulo compartido; imprimir cada token una sola vez al arrancar con su etiqueta y usar `crypto.timingSafeEqual` en la comparación. Los factories aceptan un token inyectado para tests; en producción se genera siempre y se ignora cualquier variable de entorno. Verificar que dos arranques producen tokens distintos y que el token no aparece en logs de peticiones ni en respuestas.

## 2. Datos del censo y API del censo

- [x] 2.1 Crear `censo/data/censo.json` con al menos 10 personas ficticias que incluyan `dni`, `nombre`, `apellidos`, `direccion` y `fechaNacimiento` en formato `DD-MM-AAAA`. Verificar que el archivo parsea como JSON, que cada registro tiene los cinco campos y que no hay DNIs duplicados.
- [x] 2.2 Implementar el repositorio del censo con normalización `trim()` + mayúsculas, búsqueda por DNI y lectura de solo lectura. Verificar con pruebas unitarias de coincidencia exacta, espacios exteriores, letra minúscula y DNI inexistente.
- [x] 2.3 Implementar la app de censo con `GET /censo?dni=...`, autenticación `Authorization: Bearer` con el token generado al arrancar, CORS restringido a `FRONTEND_ORIGIN`, preflight `OPTIONS` y rechazo: `501 {"error": "Not implemented"}` para `GET /censo` sin `dni`, con `dni` vacío o con parámetros adicionales; `404 {"error": "Not found"}` para cualquier otra ruta o método. No debe depender de la API de votos. Verificar con pruebas HTTP: 200 con `total`/`personas`, 401 sin token o con token incorrecto, 501 en consulta no soportada, 404 en ruta/método no soportado y 204 en preflight.
- [x] 2.4 Documentar el contrato de la API del censo en `censo/docs/censo-api.md` con ejemplos de petición y respuesta, errores 401, 501 y 404, cómo obtener el token de la consola y que la API es una simulación sustituible por cualquier endpoint que devuelva el mismo contrato. Verificar que los ejemplos `curl` del documento funcionan contra el servidor arrancado.

## 3. API de votos: registro y estado

- [x] 3.1 Implementar el almacén de votos con carga de `votos/data/votos.json`, objeto indexado por DNI, escritura atómica mediante archivo temporal y cola de escritura, y arranque con objeto vacío si el archivo no existe. Verificar con pruebas de persistencia tras recargar el módulo, de ausencia de duplicados y de fallo explícito ante un JSON corrupto.
- [x] 3.2 Implementar `POST /votos` con autenticación por el token generado al arrancar, validación del cuerpo, normalización del DNI, respuesta 201 con `dni` y `hora` ISO 8601 UTC, y errores 400, 401 y 409, incluido JSON malformado como 400. No debe consultar `censo.json` ni la API del censo. Verificar con pruebas HTTP de cada código, de la normalización, del registro de un DNI no presente en `censo.json` y de que la hora procede del reloj del servidor.
- [x] 3.3 Implementar `GET /votos/<dni>` con autenticación y respuesta `haVotado`/`hora`, incluyendo 200 para votante y no votante (aunque el DNI no esté en el censo) y 401 sin token, y normalización del DNI en la ruta. Verificar con pruebas HTTP de los casos y de la normalización.
- [x] 3.4 Documentar los endpoints de registro y estado en `votos/docs/votos-api.md`, con el token de consola, cuerpos, códigos y ejemplos. Verificar que los ejemplos `curl` funcionan contra el servidor de votos arrancado.
- [x] 3.5 Configurar CORS en la API de votos para `FRONTEND_ORIGIN`, métodos `GET, POST, OPTIONS` y cabeceras `Authorization, Content-Type`, con preflight `204` sin token. Verificar con pruebas HTTP de preflight permitido y de que las rutas no definidas siguen respondiendo 404.

## 4. Exportación CSV

- [x] 4.1 Implementar el serializador CSV con cabecera `DNI,fecha,hora,minuto,segundo`, una fila por voto, orden por hora ascendente y escapado RFC 4180 de comas, comillas y saltos de línea. Verificar con pruebas unitarias de CSV vacío, varios votos y valores con caracteres especiales.
- [x] 4.2 Implementar el cálculo del nombre `votaciones_DD_MM_AAAA.csv` usando la fecha en `Europe/Madrid` y un reloj inyectable. Verificar con pruebas para el 27/11/2026 y para las 00:30 locales, comprobando que no se usa la fecha UTC.
- [x] 4.3 Implementar `GET /votos/export` con autenticación, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment` con el nombre calculado y cuerpo CSV. Verificar con pruebas HTTP de descarga correcta, cabecera de archivo, 401 sin token, que `GET /votos/export` se resuelve como exportación y no como un DNI, y que el preflight CORS responde 204.
- [x] 4.4 Ampliar `votos/docs/votos-api.md` con el endpoint de exportación, formato del CSV y nombre del archivo. Verificar que el ejemplo de descarga produce un archivo con la cabecera y las filas esperadas.

## 5. Frontend estático

- [x] 5.1 Crear `frontend/index.html`, `frontend/styles.css`, `frontend/app.js` y `frontend/config.js`; `config.js` debe definir las URLs base de la API del censo y de la API de votos. El panel de configuración de tokens se guarda en `sessionStorage` y se envía solo en la cabecera `Authorization`. Verificar que los tokens no aparecen en el HTML ni en la URL, que cambiar `config.js` redirige las peticiones y que un `401` pide actualizar el token.
- [x] 5.2 Implementar la búsqueda por DNI contra la API del censo con envío por `Enter`, estado de carga y mensajes diferenciados para DNI vacío, 401, 404 y error de red/CORS. Verificar manualmente cada caso, incluida la búsqueda con espacios y letra minúscula.
- [x] 5.3 Implementar la ficha del votante con DNI, nombre y apellidos, dirección, fecha de nacimiento, estado de voto y hora; deshabilitar el registro si ya votó y manejar 409 al intentar duplicar. Verificar manualmente el flujo de consulta, registro y duplicado.
- [x] 5.4 Implementar la descarga del CSV usando el nombre de `Content-Disposition` y un fallback calculado en el navegador. Verificar manualmente que el archivo descargado se llama `votaciones_DD_MM_AAAA.csv` y contiene DNI y hora.
- [x] 5.5 Revisar accesibilidad y operación con teclado: foco visible, etiquetas en los campos, botones deshabilitados durante las peticiones y mensajes anunciados en una región `aria-live`. Verificar con una pasada manual solo de teclado y con el lector de pantalla del sistema.
- [x] 5.6 Verificar que `frontend/` se sirve como estáticos por un servidor web externo y que la API de votos no sirve esos archivos; comprobar el CORS y recorrer búsqueda, registro, estado y exportación desde el navegador. Si el servidor aplica CSP, comprobar que no bloquea las llamadas.

## 6. Integración y verificación final

- [x] 6.1 Ejecutar `npm test` en `votos/` y `censo/` y comprobar que las suites unitaria e integración pasan sin pruebas omitidas. Verificar el resumen del runner y corregir cualquier fallo.
- [x] 6.2 Arrancar las dos APIs por separado y publicar `frontend/` con un servidor estático externo (no desde Express); copiar los tokens de consola y recorrer el flujo completo: buscar un DNI, registrar el voto, comprobar el estado, reiniciar los servidores, actualizar los tokens, verificar que el voto persiste y descargar el CSV. Verificar también 401 sin token, 501 en consulta no soportada del censo, 404 en ruta/método no soportado del censo y 404 en ruta desconocida de la API de votos.
- [x] 6.3 Revisar que `censo/data/censo.json` no se modifica tras consultas y que `votos/data/votos.json` solo cambia al registrar votos. Verificar comparando hashes o fechas de modificación antes y después.
- [x] 6.4 Ejecutar `openspec validate sistema-apoyo-mesas-electorales --strict` y corregir cualquier aviso de los artefactos. Verificar que la validación termina sin errores ni advertencias.
- [x] 6.5 Revisar el checklist de Definition of Done del diseño: tests, validación OpenSpec, documentación, CORS, salida de QA y tokens. Verificar que cada punto está marcado con su evidencia.
- [x] 6.6 Comprobar la higiene Git: `node_modules/`, `.env`, `votos/data/votos.json`, `coverage/` no están versionados; la rama del bloque está limpia y la PR lista para su revisión y fusión (el método de fusión lo decide el responsable).

## Seguimiento del flujo de trabajo

- Revisar y aprobar los artefactos de planificación antes de implementar.
- Implementar bloque a bloque en ramas `dev_<bloque>`, con un commit por tarea tras el pass de QA, usando `git commit -s` (signoff `Signed-off-by:`).
- Abrir la PR con `gh` al cerrar cada bloque. La fusión la realiza el responsable de la revisión; no se especifica el método de fusión.
- Archivar el cambio una vez implementado y verificado.
