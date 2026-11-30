# Spec Delta

## Purpose

Registra de forma fiable qué personas han votado y a qué hora, dejando constancia persistente de la participación durante la jornada electoral.

## ADDED Requirements

### Requirement: Registrar el voto de una persona del censo

El sistema SHALL permitir marcar como votante a la persona mostrada tras una búsqueda exitosa en el censo, normalizando el DNI con espacios exteriores y mayúsculas. La API de votos SHALL confiar en el DNI recibido y SHALL no volver a validarlo contra el censo.

#### Scenario: Registro correcto

- **WHEN** el operador confirma el voto de una persona mostrada tras una búsqueda exitosa
- **THEN** el sistema registra esa persona como votante
- **AND** confirma visualmente que el voto ha quedado registrado

#### Scenario: Registro sin revalidar el censo

- **WHEN** el operador confirma el voto de una persona que acaba de devolver la búsqueda del censo
- **THEN** el sistema envía el DNI a la API de votos y registra el voto sin consultar de nuevo el censo

### Requirement: Hora del voto

El sistema SHALL guardar la fecha y hora en que se registra cada voto, usando el reloj del servidor en el momento del registro, y SHALL mostrarla junto a la persona registrada.

#### Scenario: Hora asignada por el sistema

- **WHEN** se registra un voto
- **THEN** el sistema guarda la fecha y hora del servidor en ese instante
- **AND** muestra esa hora al operador

### Requirement: Un solo voto por persona

El sistema SHALL impedir registrar más de un voto para el mismo DNI, conservando la hora del primer registro e informando de que la persona ya había votado.

#### Scenario: Intento de voto duplicado

- **WHEN** el operador intenta registrar el voto de una persona que ya figura como votante
- **THEN** el sistema no crea un segundo registro ni modifica la hora original
- **AND** muestra un aviso de que esa persona ya ha votado

### Requirement: Consulta del estado de voto

El sistema SHALL permitir consultar si un DNI ya ha votado y, en ese caso, mostrar la hora registrada, de modo que el operador lo vea antes de intentar un nuevo registro.

#### Scenario: Persona que ya votó

- **WHEN** el operador busca un DNI que ya figura como votante
- **THEN** la ficha indica que ya ha votado y muestra la hora registrada
- **AND** la acción de registrar el voto no está disponible

#### Scenario: Persona que aún no ha votado

- **WHEN** el operador busca un DNI que no figura como votante
- **THEN** la ficha indica que no ha votado y ofrece la acción de registrar el voto

### Requirement: Persistencia de los votos

Los votos registrados SHALL conservarse en almacenamiento local y SHALL seguir disponibles después de reiniciar los servidores.

#### Scenario: Reinicio del servidor

- **WHEN** los servidores se detienen y vuelven a arrancar durante la jornada
- **THEN** las personas marcadas como votantes y sus horas de voto siguen registradas

### Requirement: Protección ante un almacén corrupto

Si el archivo de votos existe pero no contiene JSON válido, el sistema SHALL negarse a arrancar con un mensaje claro y SHALL no sobrescribir el archivo.

#### Scenario: Archivo de votos corrupto

- **WHEN** el servidor arranca con un `votos/data/votos.json` que no es JSON válido
- **THEN** el proceso termina con un error y el archivo permanece intacto

### Requirement: Autenticación de la API de votos

Las operaciones de la API de votos SHALL exigir el token generado por el servidor al arrancar, enviado en la cabecera `Authorization: Bearer <token>`. Sin token o con un token incorrecto, la API SHALL responder HTTP 401 con `{"error": "Unauthorized"}` y SHALL no registrar ni revelar votos.

#### Scenario: Token de votos válido

- **WHEN** la petición incluye el token generado para la API de votos
- **THEN** la operación se procesa con normalidad

#### Scenario: Token de votos ausente o incorrecto

- **WHEN** la petición no incluye token o envía uno distinto del generado al arrancar
- **THEN** la respuesta es HTTP 401 con `{"error": "Unauthorized"}`
- **AND** no se registra ningún voto ni se devuelven datos de votación
