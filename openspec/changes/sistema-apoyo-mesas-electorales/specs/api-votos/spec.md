# Spec Delta

## Purpose

Define el contrato REST propio de la mesa para registrar votos, consultar su estado y obtener la exportación, separado de la API del censo, protegido por un token generado al arrancar y sin dependencia de los datos del censo.

## ADDED Requirements

### Requirement: Firma del contrato de la API de votos

La API de votos SHALL exponer `POST /votos`, `GET /votos/<dni>` y `GET /votos/export` con autenticación `Authorization: Bearer <token>`, y SHALL devolver los códigos, cabeceras y cuerpos definidos en los escenarios de este requisito.

#### Scenario: Firma del registro

- **WHEN** se solicita `POST /votos` con `{ "dni": string }` y un token válido
- **THEN** HTTP 201 devuelve `{ "dni": string, "hora": string }` con `hora` en ISO 8601 UTC
- **AND** HTTP 400 devuelve `{ "error": "Bad Request" }`
- **AND** HTTP 409 devuelve `{ "error": "Already voted" }`

#### Scenario: Firma de la consulta de estado

- **WHEN** se solicita `GET /votos/<dni>` con un token válido
- **THEN** HTTP 200 devuelve `{ "haVotado": boolean, "hora": string | null }`

#### Scenario: Firma de la exportación

- **WHEN** se solicita `GET /votos/export` con un token válido
- **THEN** HTTP 200 devuelve `Content-Type: text/csv; charset=utf-8`
- **AND** `Content-Disposition: attachment; filename="votaciones_DD_MM_AAAA.csv"`
- **AND** el cuerpo es CSV con cabecera `DNI,fecha,hora,minuto,segundo`

#### Scenario: Firma de los errores comunes

- **WHEN** la petición no puede atenderse
- **THEN** HTTP 401 devuelve `{ "error": "Unauthorized" }`
- **AND** HTTP 404 devuelve `{ "error": "Not found" }`
- **AND** HTTP 204 de preflight no tiene cuerpo

### Requirement: Registro de un voto

La API de votos SHALL exponer `POST /votos` con un cuerpo JSON `{"dni": "<valor>"}` y SHALL responder HTTP 201 con el DNI normalizado y la hora del registro en formato ISO 8601 UTC. La API SHALL confiar en el DNI recibido y SHALL no consultar el censo ni el archivo `censo/data/censo.json`.

#### Scenario: Voto registrado

- **WHEN** se envía `POST /votos` con un DNI y un token válido
- **THEN** la respuesta es HTTP 201
- **AND** el cuerpo contiene `dni` y `hora` con la marca temporal del registro

#### Scenario: DNI normalizado al registrar

- **WHEN** se envía `POST /votos` con un DNI que incluye espacios exteriores o la letra final en minúscula
- **THEN** el voto se registra con el DNI normalizado
- **AND** la respuesta devuelve ese DNI normalizado

#### Scenario: Registro sin revalidar el censo

- **WHEN** se envía `POST /votos` con un DNI que no aparece en `censo/data/censo.json`
- **THEN** la API registra el voto igualmente
- **AND** no consulta la API del censo ni el archivo del censo

#### Scenario: Cuerpo inválido

- **WHEN** la petición no incluye un DNI válido en el cuerpo
- **THEN** la respuesta es HTTP 400 con `{"error": "Bad Request"}`
- **AND** no se registra ningún voto

#### Scenario: Cuerpo que no es JSON válido

- **WHEN** el cuerpo de `POST /votos` no es JSON válido
- **THEN** la respuesta es HTTP 400 con `{"error": "Bad Request"}`
- **AND** no se registra ningún voto

#### Scenario: Voto duplicado

- **WHEN** se intenta registrar un DNI que ya ha votado
- **THEN** la respuesta es HTTP 409 con `{"error": "Already voted"}`
- **AND** se conserva la hora del primer registro

### Requirement: Consulta del estado de un voto

La API de votos SHALL exponer `GET /votos/<dni>` y SHALL devolver si ese DNI ha votado y, cuando corresponda, la hora registrada.

#### Scenario: DNI que ya votó

- **WHEN** se consulta un DNI registrado como votante con un token válido
- **THEN** la respuesta es HTTP 200 con `haVotado` igual a `true` y la `hora` del registro

#### Scenario: DNI que aún no votó

- **WHEN** se consulta un DNI que no ha votado, esté o no en el censo, con un token válido
- **THEN** la respuesta es HTTP 200 con `haVotado` igual a `false` y `hora` nula

#### Scenario: DNI normalizado en la consulta

- **WHEN** se consulta `GET /votos/<dni>` con espacios exteriores o la letra final en minúscula
- **THEN** la API aplica la misma normalización y devuelve el estado del DNI canónico

### Requirement: Descarga de la exportación

La API de votos SHALL exponer `GET /votos/export` y SHALL responder HTTP 200 con `Content-Type: text/csv; charset=utf-8` y `Content-Disposition: attachment` con el nombre `votaciones_DD_MM_AAAA.csv`.

#### Scenario: Descarga correcta

- **WHEN** se solicita `GET /votos/export` con un token válido
- **THEN** la respuesta es HTTP 200 con contenido CSV
- **AND** la cabecera `Content-Disposition` incluye el nombre de archivo con la fecha local

#### Scenario: La exportación no se interpreta como un DNI

- **WHEN** se solicita `GET /votos/export` con un token válido
- **THEN** la respuesta es el CSV de exportación y no una consulta del DNI `export`

### Requirement: Autenticación por token de la API de votos

Todas las operaciones de la API de votos SHALL exigir el token generado por el servidor al arrancar, enviado en `Authorization: Bearer <token>`. Sin token o con un token incorrecto, la API SHALL responder HTTP 401 con `{"error": "Unauthorized"}`.

#### Scenario: Token válido

- **WHEN** la petición incluye el token generado para la API de votos
- **THEN** la operación se procesa con normalidad

#### Scenario: Token ausente o incorrecto

- **WHEN** la petición no incluye token o envía uno distinto del generado al arrancar
- **THEN** la respuesta es HTTP 401 con `{"error": "Unauthorized"}`
- **AND** no se ejecuta ninguna operación sobre los votos

### Requirement: CORS de la API de votos

La API de votos SHALL permitir las peticiones del frontend desde el origen configurado, con métodos `GET, POST, OPTIONS` y cabeceras `Authorization, Content-Type`. Las peticiones `OPTIONS` de preflight sobre rutas definidas SHALL responder HTTP 204 sin exigir token.

#### Scenario: Preflight CORS

- **WHEN** el navegador envía `OPTIONS /votos` desde el origen del frontend
- **THEN** la respuesta es HTTP 204 con los encabezados CORS permitidos
- **AND** no se exige token

#### Scenario: Origen no permitido

- **WHEN** la petición procede de un origen distinto del configurado
- **THEN** la API no concede acceso CORS a ese origen

### Requirement: Rutas no soportadas de la API de votos

La API de votos SHALL responder HTTP 404 con `{"error": "Not found"}` a cualquier ruta o método que no esté definido en su contrato, con independencia del token enviado. Las peticiones `OPTIONS` de preflight sobre rutas definidas se rigen por el requisito de CORS.

#### Scenario: Ruta desconocida

- **WHEN** se solicita una ruta distinta de `/votos` o `/votos/<dni>` con un método no definido
- **THEN** la respuesta es HTTP 404 con `{"error": "Not found"}`

#### Scenario: Ruta desconocida sin token

- **WHEN** se solicita una ruta no definida sin token
- **THEN** la respuesta es HTTP 404 con `{"error": "Not found"}`

#### Scenario: Consulta sin DNI

- **WHEN** se solicita `GET /votos` sin DNI
- **THEN** la respuesta es HTTP 404 con `{"error": "Not found"}`
