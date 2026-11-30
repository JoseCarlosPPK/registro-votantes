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

Copia el `Votos API token:` impreso por consola. Ver `votos/README.md`. La API de
exportación CSV `GET /votos/export` se documenta al completar el bloque 4
(`votos/docs/votos-api.md`, sección ampliada) y **no** forma parte de este bloque 3.
