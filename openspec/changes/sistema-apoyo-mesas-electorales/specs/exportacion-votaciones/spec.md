# Spec Delta

## Purpose

Permite obtener al cierre de la jornada un listado de participación en formato CSV, listo para descargar y tratar fuera de la aplicación.

## ADDED Requirements

### Requirement: Exportar el listado de participación en CSV

El sistema SHALL generar un archivo CSV con una fila por cada persona que haya votado, incluyendo como mínimo su DNI y la hora del voto, y SHALL ofrecer su descarga en un solo paso.

#### Scenario: Exportación con votos registrados

- **WHEN** el operador solicita la exportación y existen votos registrados
- **THEN** el sistema descarga un archivo CSV con una fila por votante
- **AND** cada fila contiene el DNI y la hora del voto

#### Scenario: Exportación sin votos registrados

- **WHEN** el operador solicita la exportación y no existe ningún voto
- **THEN** el sistema descarga un CSV válido con la fila de cabecera y sin filas de datos

### Requirement: Nombre del archivo con la fecha actual

El archivo exportado SHALL llamarse `votaciones_DD_MM_AAAA.csv`, sustituyendo la fecha por el día de la exportación en la zona horaria `Europe/Madrid`, con dos dígitos para día y mes y cuatro para el año.

#### Scenario: Nombre generado para el 27 de noviembre de 2026

- **WHEN** el operador exporta el listado el 27 de noviembre de 2026
- **THEN** el archivo descargado se llama `votaciones_27_11_2026.csv`

#### Scenario: Exportación pasada la medianoche local

- **WHEN** la exportación se realiza a las 00:30 de la zona horaria `Europe/Madrid`
- **THEN** el nombre del archivo usa la fecha local de ese instante y no la fecha UTC

### Requirement: Contenido legible del CSV

El CSV SHALL incluir una cabecera `DNI,fecha,hora,minuto,segundo`, SHALL ordenar las filas por hora ascendente y SHALL escapar los valores que contengan comas, comillas o saltos de línea para que cada registro se mantenga en una sola fila. El archivo SHALL usar codificación UTF-8.

#### Scenario: Valores con caracteres especiales

- **WHEN** un valor exportado contiene una coma o comillas
- **THEN** el CSV lo entrecomilla y escapa correctamente
- **AND** el archivo sigue siendo interpretable por una herramienta de hoja de cálculo

#### Scenario: Orden de las filas

- **WHEN** existen varios votos con horas distintas
- **THEN** las filas aparecen ordenadas de la hora más antigua a la más reciente

### Requirement: Acceso autenticado a la exportación

La exportación SHALL requerir el token generado por el servidor al arrancar y SHALL responder HTTP 401 con `{"error": "Unauthorized"}` cuando falte o no coincida.

#### Scenario: Exportación sin token

- **WHEN** se solicita la exportación sin token o con un token incorrecto
- **THEN** la respuesta es HTTP 401 con `{"error": "Unauthorized"}`
- **AND** no se descarga ningún archivo CSV
