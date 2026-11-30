# Propuesta

## Por qué

En las mesas electorales la verificación de votantes se hace sobre listados en papel ordenados por nombre, mientras que el votante entrega su DNI. Esa búsqueda indirecta ralentiza la mesa en momentos de alta afluencia, favorece errores humanos al leer y marcar registros y deja la participación sin un registro estructurado ni exportable al cierre de la jornada.

## Qué cambios se proponen

- Crear una interfaz web estática de apoyo a la mesa electoral que busque votantes directamente por DNI y muestre DNI, nombre y apellidos, dirección del hogar y fecha de nacimiento.
- Permitir marcar a una persona como votante y guardar la hora exacta del registro, persistiendo el estado en un archivo local para que sobreviva a reinicios del servidor.
- Permitir exportar en un clic el listado de participación en CSV, con DNI y hora de voto, usando el nombre `votaciones_DD_MM_AAAA.csv`.
- Separar dos servicios independientes y sin código compartido: una **API del censo** que simula el endpoint del ayuntamiento y una **API de votos** que gestiona el registro y la exportación de la mesa.
- Servir la interfaz como archivos estáticos desde un servidor web externo; los servicios Node.js solo exponen sus APIs y el repositorio no incluye la configuración de ese servidor.
- Proteger ambas APIs con un token generado al arrancar y mostrado por consola, que el operador copia en la interfaz.
- Exponer `GET /censo?dni=<valor>` como única operación funcional de la API del censo, devolviendo el total de coincidencias y el array de personas.
- Responder `{"error": "Not implemented"}` con HTTP 501 si se usa `/censo` con un parámetro distinto de `dni` (o sin `dni`), y `{"error": "Not found"}` con HTTP 404 para cualquier otra ruta o método.
- Usar un `censo/data/censo.json` local como fuente de datos simulada de la API del censo, con el DNI como identificador único de persona y la estructura preparada para sustituirse por una fuente oficial o por cualquier endpoint que devuelva el mismo contrato.
- No revalidar en la API de votos el DNI contra el censo: la interfaz solo ofrece registrar votos de personas que acaba de encontrar en `/censo`.

## Capacidades

### Capacidades nuevas

- `consulta-censo`: búsqueda de votantes por DNI y presentación de sus datos clave para la verificación visual en la mesa.
- `registro-votacion`: marcado de una persona como votante, consulta de su estado, hora de registro y persistencia local.
- `exportacion-votaciones`: generación y descarga del CSV de participación con el nombre basado en la fecha actual.
- `api-censo`: contrato REST de consulta del censo (`GET /censo?dni=...`), autenticación por token generado al arrancar y rechazo explícito del resto de rutas y métodos.
- `api-votos`: contrato REST de la mesa para registrar votos, consultar su estado y descargar la exportación, protegido por token generado al arrancar y sin dependencia de los datos del censo.

### Capacidades modificadas

Ninguna. El proyecto no tiene especificaciones previas.

## Impacto

- Tres piezas separadas: frontend estático (`frontend/`) con HTML, CSS y JavaScript servido por un servidor web externo (fuera del alcance del repositorio) y no por Express; cada API es un paquete Node independiente con su propio `npm init`, `package.json`, `package-lock.json`, `node_modules`, `.env.example`, token, datos y pruebas (`votos/` y `censo/`). No hay código compartido ni paquete npm raíz; puede haber un `Makefile` externo en la raíz con `make dev`. Las URLs de las APIs se configuran en `frontend/config.js`.
- La API del censo es una simulación local prescindible: puede eliminarse y sustituirse por un endpoint real o mock que devuelva el mismo contrato, cambiando solo `censoApiUrl` en `frontend/config.js`; ni el frontend ni la API de votos dependen de su implementación.
- Datos locales: `censo/data/censo.json` (censo simulado, usado solo por la API del censo) y `votos/data/votos.json`.
- Autenticación por token en ambas APIs mediante cabecera `Authorization: Bearer`; cada API genera un token efímero al arrancar y lo muestra por consola. El operador los copia en la interfaz.
- CORS en ambas APIs para permitir las llamadas desde el origen del frontend (`FRONTEND_ORIGIN`).
- Interfaz web de una sola pantalla: configuración de tokens, búsqueda, ficha del votante, estado de voto, acción de marcar voto y botón de exportación.
- Flujo de trabajo TDD con agentes separados de tests, desarrollo y QA: el agente de tests crea los tests desde las specs y sus contratos, el de desarrollo implementa sin verlos y QA ejecuta y devuelve su informe como salida sin persistirlo. Una rama por bloque, un commit por tarea con signoff `-s` y PR a GitHub con `gh`.
- Sin autenticación de usuarios ni multimesa en este alcance; el sistema cubre una mesa electoral concreta.
