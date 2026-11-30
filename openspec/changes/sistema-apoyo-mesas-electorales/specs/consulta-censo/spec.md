# Spec Delta

## Purpose

Permite a las personas de la mesa localizar a un votante por su DNI y verificar visualmente sus datos antes de autorizar el voto. La interfaz es estática y la sirve un servidor web externo, no Express.

## ADDED Requirements

### Requirement: Firma del archivo de configuración del frontend

El frontend SHALL obtener las URLs de las APIs de un archivo `frontend/config.js` con la forma exacta definida en este requisito, sin tokens ni secretos.

#### Scenario: Firma de config.js

- **WHEN** el navegador carga `frontend/config.js`
- **THEN** define `window.APP_CONFIG = { censoApiUrl: string, votesApiUrl: string }`
- **AND** `censoApiUrl` es la URL base de la API del censo y `votesApiUrl` la de la API de votos
- **AND** el archivo no contiene tokens ni secretos

### Requirement: Búsqueda directa por DNI

El sistema SHALL permitir introducir un DNI y consultar el censo por ese identificador, normalizando espacios exteriores y la letra final a mayúsculas antes de comparar.

#### Scenario: Búsqueda de un DNI existente

- **WHEN** el operador introduce un DNI presente en el censo y confirma la búsqueda
- **THEN** el sistema muestra el resultado correspondiente sin recargar la página

#### Scenario: DNI con espacios o letra minúscula

- **WHEN** el operador introduce el DNI con espacios alrededor o con la letra final en minúscula
- **THEN** el sistema lo trata como el mismo DNI y devuelve la misma persona

#### Scenario: Búsqueda vacía

- **WHEN** el operador confirma la búsqueda sin introducir ningún DNI
- **THEN** el sistema no realiza la consulta y muestra un aviso de que el DNI es obligatorio

### Requirement: Datos del votante para verificación

Cuando existe una coincidencia, el sistema SHALL mostrar el DNI, el nombre y apellidos, la dirección del hogar y la fecha de nacimiento de la persona.

#### Scenario: Ficha del votante encontrado

- **WHEN** la búsqueda devuelve una persona
- **THEN** el sistema muestra su DNI, nombre y apellidos, dirección del hogar y fecha de nacimiento
- **AND** ofrece la acción de registrar su voto

### Requirement: Resultado sin coincidencias

El sistema SHALL informar de forma explícita cuando el DNI consultado no aparece en el censo y SHALL impedir registrar un voto para esa búsqueda.

#### Scenario: DNI inexistente

- **WHEN** la búsqueda no devuelve ninguna persona
- **THEN** el sistema muestra un mensaje indicando que el DNI no está en el censo
- **AND** no muestra la acción de registrar el voto

### Requirement: Integridad del DNI en la búsqueda

El sistema SHALL asumir que el DNI identifica de forma única a una persona del censo. Si la consulta devolviera más de una coincidencia, el sistema SHALL mostrar todas las coincidencias y SHALL impedir el registro del voto, indicando que el censo contiene datos inconsistentes.

#### Scenario: Varias personas con el mismo DNI

- **WHEN** la búsqueda devuelve varias personas con el mismo DNI
- **THEN** el sistema muestra la lista de coincidencias con DNI, nombre y apellidos
- **AND** no permite registrar el voto de ninguna de ellas hasta corregir el censo

### Requirement: Interfaz estática servible por un servidor web externo

La interfaz SHALL estar compuesta por archivos estáticos (HTML, CSS y JavaScript) y SHALL poder servirse desde un servidor web estático externo sin que la API de votos sirva contenido estático. El repositorio SHALL NOT incluir configuración de ese servidor.

#### Scenario: Carga desde un servidor estático externo

- **WHEN** se publica el directorio `frontend/` en un servidor web estático externo
- **THEN** la interfaz carga en el navegador y realiza sus peticiones a las APIs configuradas
- **AND** la API de votos no sirve el HTML de la interfaz

### Requirement: Configuración de las URLs de las APIs

La interfaz SHALL obtener las URLs base de la API del censo y de la API de votos desde un archivo de configuración estático (`frontend/config.js`), sin codificarlas en el HTML ni en el JavaScript de la aplicación.

#### Scenario: Cambio de URLs sin tocar el código

- **WHEN** se modifican las URLs en `frontend/config.js` y se recarga la interfaz
- **THEN** las peticiones se dirigen a las nuevas URLs

#### Scenario: Sustitución de la API del censo

- **WHEN** `censoApiUrl` apunta a otro endpoint que devuelve el mismo contrato de censo
- **THEN** la interfaz sigue funcionando sin cambios en su código
- **AND** la API de votos no se ve afectada
