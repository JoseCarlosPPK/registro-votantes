# Spec Delta

## Purpose

Define el contrato REST mínimo que simula la consulta del censo municipal, aislándolo de la fuente de datos y dejando el resto de la API del censo explícitamente no soportado.

## ADDED Requirements

### Requirement: Firma del contrato de la API del censo

La API del censo SHALL exponer únicamente `GET /censo?dni=<string>` con autenticación `Authorization: Bearer <token>`, y SHALL devolver los códigos y cuerpos definidos en los escenarios de este requisito.

#### Scenario: Firma de la consulta correcta

- **WHEN** se solicita `GET /censo?dni=<string>` con `Authorization: Bearer <token>`
- **THEN** la respuesta es HTTP 200 con el cuerpo `{ "total": number, "personas": Persona[] }`

#### Scenario: Firma de las respuestas de error

- **WHEN** la petición no puede atenderse
- **THEN** HTTP 401 devuelve `{ "error": "Unauthorized" }`
- **AND** HTTP 501 devuelve `{ "error": "Not implemented" }`
- **AND** HTTP 404 devuelve `{ "error": "Not found" }`
- **AND** HTTP 204 no tiene cuerpo

#### Scenario: Firma de la persona

- **WHEN** la respuesta incluye una persona
- **THEN** cada elemento de `personas` tiene la forma `{ "dni": string, "nombre": string, "apellidos": string, "direccion": string, "fechaNacimiento": "AAAA-MM-DD" }`

### Requirement: Consulta del censo por DNI

El sistema SHALL exponer `GET /censo?dni=<valor>` como única operación funcional de la API del censo y SHALL responder con HTTP 200 y un objeto JSON con el número total de coincidencias y el array de personas encontradas.

#### Scenario: DNI con una coincidencia

- **WHEN** se solicita `GET /censo?dni=12345678Z` con un token válido y el censo contiene esa persona
- **THEN** la respuesta es HTTP 200
- **AND** el cuerpo contiene `total` igual a 1 y `personas` con un elemento

#### Scenario: DNI sin coincidencias

- **WHEN** se solicita `GET /censo?dni=00000000X` con un token válido y ese DNI no existe en el censo
- **THEN** la respuesta es HTTP 200
- **AND** el cuerpo contiene `total` igual a 0 y `personas` como array vacío

#### Scenario: Normalización del DNI consultado

- **WHEN** el valor de `dni` incluye espacios exteriores o la letra final en minúscula
- **THEN** la API compara el DNI normalizado y devuelve las mismas coincidencias que con el valor canónico

### Requirement: Estructura de cada persona

Cada elemento de `personas` SHALL incluir los campos `dni`, `nombre`, `apellidos`, `direccion` y `fechaNacimiento`, siendo la fecha de nacimiento una cadena en formato ISO 8601 `AAAA-MM-DD`.

#### Scenario: Campos devueltos

- **WHEN** la consulta devuelve una persona
- **THEN** el objeto de esa persona contiene los campos `dni`, `nombre`, `apellidos`, `direccion` y `fechaNacimiento`
- **AND** `fechaNacimiento` tiene el formato `AAAA-MM-DD`

### Requirement: Unicidad del DNI

El censo SHALL contener como máximo una persona por DNI, de modo que el DNI identifique de forma unívoca a un votante.

#### Scenario: DNI único en el censo

- **WHEN** se carga el censo
- **THEN** no existen dos personas con el mismo DNI normalizado

### Requirement: Autenticación por token de la API del censo

La operación `GET /censo?dni=<valor>` SHALL exigir el token generado por el servidor al arrancar y enviado en la cabecera `Authorization: Bearer <token>`. Sin token o con un token incorrecto, la API SHALL responder HTTP 401 con `{"error": "Unauthorized"}`.

#### Scenario: Token válido

- **WHEN** la petición incluye la cabecera `Authorization: Bearer <token>` con el token generado por el servidor al arrancar
- **THEN** la API procesa la consulta del censo

#### Scenario: Token ausente o incorrecto

- **WHEN** la petición no incluye la cabecera de autorización o el token no coincide
- **THEN** la respuesta es HTTP 401 con `{"error": "Unauthorized"}`
- **AND** no se devuelven datos del censo

#### Scenario: El token no se filtra

- **WHEN** la API responde a cualquier petición
- **THEN** la respuesta no incluye el token generado

### Requirement: Consulta de solo lectura

La operación `GET /censo?dni=<valor>` SHALL limitarse a leer el censo y SHALL no modificar el archivo de datos del censo.

#### Scenario: El censo no cambia tras una consulta

- **WHEN** se realizan una o varias consultas al censo
- **THEN** el contenido de `censo/data/censo.json` permanece inalterado

### Requirement: Rechazo de consultas no soportadas sobre /censo

La API del censo SHALL tratar `GET /censo` como endpoint únicamente cuando la petición incluya el parámetro `dni` con un valor no vacío y no incluya ningún otro parámetro de consulta. En caso contrario, SHALL responder HTTP 501 con `{"error": "Not implemented"}`, con independencia del token enviado.

#### Scenario: Parámetro de consulta no soportado

- **WHEN** se solicita `GET /censo?otra_cosa=valor`
- **THEN** la respuesta es HTTP 501 con `{"error": "Not implemented"}`

#### Scenario: Consulta sin parámetro dni

- **WHEN** se solicita `GET /censo` sin el parámetro `dni`
- **THEN** la respuesta es HTTP 501 con `{"error": "Not implemented"}`

#### Scenario: Consulta con dni vacío

- **WHEN** se solicita `GET /censo?dni=` o `GET /censo?dni=%20%20`
- **THEN** la respuesta es HTTP 501 con `{"error": "Not implemented"}`

#### Scenario: Parámetro adicional junto a dni

- **WHEN** se solicita `GET /censo?dni=12345678Z&otra_cosa=valor`
- **THEN** la respuesta es HTTP 501 con `{"error": "Not implemented"}`

### Requirement: Rechazo de rutas y métodos no soportados

Cualquier ruta distinta de `/censo` o método distinto de `GET` sobre `/censo`, salvo las peticiones `OPTIONS` de preflight, SHALL responder HTTP 404 con `{"error": "Not found"}`, con independencia del token enviado.

#### Scenario: Ruta no soportada

- **WHEN** se solicita una ruta distinta de `/censo`
- **THEN** la respuesta es HTTP 404 con `{"error": "Not found"}`

#### Scenario: Método no soportado sobre la ruta del censo

- **WHEN** se solicita `POST /censo?dni=12345678Z` u otro método distinto de GET
- **THEN** la respuesta es HTTP 404 con `{"error": "Not found"}`

### Requirement: Preflight CORS de la API del censo

Las peticiones `OPTIONS` de preflight sobre `/censo` SHALL responder HTTP 204 con los encabezados CORS permitidos y sin exigir token.

#### Scenario: Preflight CORS

- **WHEN** el navegador envía una petición `OPTIONS` de preflight a `/censo`
- **THEN** la API responde con los encabezados CORS permitidos y sin exigir token
- **AND** la respuesta es HTTP 204
