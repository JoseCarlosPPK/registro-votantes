# API de votos

Paquete Node.js independiente (`votos/`). **No** conoce ni consume la API de censo ni
`censo/data/censo.json`, **no** revalida el DNI contra el censo, y **no** sirve contenido
estático del frontend.

- Puerto: `VOTES_PORT`, `4000` por defecto.
- Origen CORS permitido: `FRONTEND_ORIGIN` (obligatorio, sin valor por defecto).
- Datos: `votos/data/votos.json`, objeto indexado por DNI normalizado (no versionado).
- Contrato base también en la spec `api-votos`.

## Autenticación

Todas las operaciones exigen el token generado por el servidor al arrancar, en la cabecera:

```text
Authorization: Bearer <token>
```

- El token se imprime **una sola vez** por consola al arrancar con la etiqueta
  `Votos API token:`, por ejemplo:

  ```text
  [votos] API escuchando en http://localhost:4000
  Votos API token: <token>
  ```

- **No** se configura por variable de entorno ni se persiste en disco: cada arranque
  genera un token nuevo con `crypto.randomBytes(32).toString('base64url')`.
- **Tras reiniciar la API hay que copiar el nuevo token**; con token ausente o incorrecto
  se responde `401 {"error":"Unauthorized"}` y **no se registra ni revela** ningún voto.
- El token nunca se devuelve en el cuerpo ni en las cabeceras, no se registra en logs y
  no aparece en la URL. La comparación usa `crypto.timingSafeEqual`.

## CORS

- Origen permitido: el valor exacto de `FRONTEND_ORIGIN`.
- Métodos permitidos: `GET, POST, OPTIONS`.
- Cabeceras permitidas: `Authorization, Content-Type`.
- Preflight `OPTIONS` sobre rutas definidas (`/votos`, `/votos/<dni>`, `/votos/export`)
  responde `204` sin cuerpo y **sin exigir token**. Origen no permitido → no se concede CORS.

```bash
curl -i -X OPTIONS \
  -H "Origin: http://localhost:8080" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Authorization, Content-Type" \
  http://localhost:4000/votos
```

## `POST /votos` — registrar voto

Registra un votante. Confía en el DNI recibido; **no** consulta el censo.

| Elemento | Valor |
| --- | --- |
| Método/ruta | `POST /votos` |
| Cabecera | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| Cuerpo | `{ "dni": "<valor>" }` |

**Normalización del DNI**: `trim()` + mayúsculas; se almacena y responde el DNI canónico.
Un DNI no presente en el censo se registra igualmente.

### Respuesta `201 Created`

```json
{ "dni": "12345678Z", "hora": "2026-11-27T09:15:30.000Z" }
```

- `dni`: DNI normalizado.
- `hora`: hora del registro generada por el **reloj del servidor**, ISO 8601 UTC (`toISOString()`, sufijo `Z`).

### Errores de `POST /votos`

| Estado | Cuerpo | Cuándo |
| --- | --- | --- |
| `400 Bad Request` | `{ "error": "Bad Request" }` | Cuerpo no es JSON válido; no es un objeto; falta `dni`; `dni` no es string; `dni` vacío/espacios. No se registra ningún voto. |
| `401 Unauthorized` | `{ "error": "Unauthorized" }` | Token ausente o incorrecto. No se registra ningún voto. |
| `409 Conflict` | `{ "error": "Already voted" }` | El DNI (normalizado) ya ha votado; se conserva la hora original. |

### Ejemplos `curl`

```bash
TOKEN="<token de la consola>"

# registrar (normaliza DNI)
curl -sS -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "dni": " 12345678z " }' \
  http://localhost:4000/votos

# duplicado -> 409
curl -i -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "dni": "12345678Z" }' \
  http://localhost:4000/votos

# cuerpo inválido -> 400
curl -i -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "otro": "x" }' \
  http://localhost:4000/votos

# JSON malformado -> 400
curl -i -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary '{ "dni": "12345678Z", ' \
  http://localhost:4000/votos

# 401 sin token
curl -i -X POST -H "Content-Type: application/json" \
  -d '{ "dni": "12345678Z" }' http://localhost:4000/votos
```

## `GET /votos/<dni>` — estado

Consulta si un DNI ha votado. **No** requiere que el DNI esté en el censo.

| Elemento | Valor |
| --- | --- |
| Método/ruta | `GET /votos/<dni>` |
| Cabecera | `Authorization: Bearer <token>` |

**Normalización del DNI**: `trim()` + mayúsculas; `GET /votos/12345678z` ≡ `GET /votos/12345678Z`.

### Respuesta `200 OK`

```json
{ "haVotado": true, "hora": "2026-11-27T09:15:30.000Z" }
```

o, si no ha votado:

```json
{ "haVotado": false, "hora": null }
```

- `GET /votos` sin DNI → `404 {"error":"Not found"}`.
- `GET /votos/<dni>` sin token / token incorrecto → `401 {"error":"Unauthorized"}`.

```bash
TOKEN="<token de la consola>"
curl -sS -H "Authorization: Bearer $TOKEN" http://localhost:4000/votos/12345678Z
curl -sS -H "Authorization: Bearer $TOKEN" http://localhost:4000/votos/99999999Q
curl -i http://localhost:4000/votos/12345678Z   # 401 sin token
```

## Persistencia

- `votos/data/votos.json` es un objeto indexado por DNI normalizado:
  `{ "12345678Z": { "dni": "12345678Z", "hora": "2026-11-27T09:15:30.000Z" } }`.
- Cada escritura es **atómica** (archivo temporal + `rename`) y las escrituras se **serializan con una cola** en memoria; dos registros simultáneos del mismo DNI producen un `201` y un `409`, y el archivo queda válido.
- Si el archivo **no existe**, se parte de objeto vacío. Si existe pero **no es JSON válido** (o no es un objeto indexado por DNI), el proceso **falla con mensaje claro** y **no sobrescribe** el archivo.

## Errores comunes

| Estado | Cuerpo | Cuándo |
| --- | --- | --- |
| `401 Unauthorized` | `{ "error": "Unauthorized" }` | Token ausente o incorrecto. |
| `400 Bad Request` | `{ "error": "Bad Request" }` | Cuerpo inválido / JSON malformado en `POST /votos`. |
| `409 Conflict` | `{ "error": "Already voted" }` | Voto duplicado. |
| `404 Not Found` | `{ "error": "Not found" }` | Cualquier ruta o método no definido; `GET /votos` sin DNI. Sin token. |
| `204 No Content` | — | Preflight CORS. Sin token. |

## Arranque

```bash
cd votos
npm install
cp .env.example .env
npm start        # o `npm run dev`
```

Copia el `Votos API token:` impreso por consola. Ver `votos/README.md`.

## `GET /votos/export` — exportación CSV (bloque 4)

Descarga el listado de participación. `GET /votos/export` se resuelve como
exportación, **no** como un DNI `export`. Requiere `Authorization: Bearer <token>`.
**No** modifica `votos/data/votos.json`. Preflight `OPTIONS /votos/export` → `204` sin
token. `GET /votos/export` sin token / token incorrecto → `401 {"error":"Unauthorized"}`,
sin descargar CSV. `GET /votos/export` **se registra antes que `GET /votos/<dni>`**.

### Cabeceras de respuesta

| Cabecera | Valor |
| --- | --- |
| `Content-Type` | `text/csv; charset=utf-8` |
| `Content-Disposition` | `attachment; filename="votaciones_DD_MM_AAAA.csv"` |

### Cuerpo CSV

- Cabecera exacta `DNI,fecha,hora,minuto,segundo`.
- **Una fila por voto**, con `DNI` normalizado y `fecha,hora,minuto,segundo` derivados de la `hora` ISO 8601 UTC del registro.
- **Orden por hora ascendente**.
- **Escapado RFC 4180**: se entrecomilla el valor y se duplican comillas internas si
  contiene coma, comilla, `\r` o `\n`.
- **UTF-8 sin BOM**. (En los datos actuales `dni`/`hora` no llevan acentos.)
- Sin votos: solo la cabecera `DNI,fecha,hora,minuto,segundo` (CSV válido).

```csv
DNI,fecha,hora,minuto,segundo
12345678Z,27-11-2026,09,15,30
87654321X,27-11-2026,09,15,31
```

### Nombre del archivo

`votaciones_DD_MM_AAAA.csv`, con **día y mes a dos dígitos** y **año a cuatro**, usando
la **fecha del día de la exportación en `Europe/Madrid`** (no la fecha UTC). Una
exportación a las `00:30` locales no lleva el día anterior. Reloj inyectable en el
servidor. Ejemplo `27/11/2026` → `votaciones_27_11_2026.csv`.

### Ejemplo `curl`

```bash
TOKEN="<token de la consola>"

# descargar a un archivo (nombre fijo) y ver cabeceras
curl -sS \
  -H "Authorization: Bearer $TOKEN" \
  -D /tmp/cabeceras.txt \
  -o votaciones.csv \
  http://localhost:4000/votos/export

# 401 sin token
curl -i http://localhost:4000/votos/export
```

`Content-Type: text/csv; charset=utf-8`,
`Content-Disposition: attachment; filename="votaciones_DD_MM_AAAA.csv"`, cuerpo con
`DNI,fecha,hora,minuto,segundo` + filas.
