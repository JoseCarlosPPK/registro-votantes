# API del censo

Contrato de la API simulada del censo municipal. Es un paquete Node.js independiente
(`censo/`) que **no** conoce ni consume la API de votos y que **no** sirve contenido
estático del frontend.

La API expone **únicamente** `GET /censo?dni=<valor>`. Es una **simulación sustituible**:
puede reemplazarse por cualquier endpoint (mock, fichero servido, API real) que devuelva
el mismo contrato; solo hay que cambiar `censoApiUrl` en `frontend/config.js`. No hay otros
endpoints funcionales.

- Paquete: `censo/`
- Puerto: `CENSO_PORT`, `4001` por defecto.
- Origen CORS permitido: `FRONTEND_ORIGIN` (obligatorio, sin valor por defecto).
- Fuente de datos: `censo/data/censo.json` (array JSON, **solo lectura**, **personas
  ficticias**, una por DNI). Ninguna consulta modifica el archivo.

## Autenticación

Todas las operaciones exigen el token generado por el servidor al arrancar, en la cabecera:

```text
Authorization: Bearer <token>
```

- El token se imprime **una sola vez** por consola al arrancar con la etiqueta
  `Censo API token:`, por ejemplo:

  ```text
  [censo] API escuchando en http://localhost:4001
  Censo API token: <token>
  ```

- **No** se configura por variable de entorno ni se persiste en disco: cada arranque
  genera un token nuevo con `crypto.randomBytes(32).toString('base64url')`.
- **Tras reiniciar la API hay que copiar el nuevo token** en la interfaz; con un token
  ausente o incorrecto se responde `401`.
- El token nunca se devuelve en el cuerpo ni en las cabeceras de las respuestas, no se
  registra en logs de peticiones y no aparece en la URL. La comparación usa
  `crypto.timingSafeEqual`.

## CORS

- Origen permitido: el valor exacto de `FRONTEND_ORIGIN` (esquema, host y puerto).
- Métodos permitidos: `GET, POST, OPTIONS`.
- Cabeceras permitidas: `Authorization, Content-Type`.
- Preflight: `OPTIONS /censo` responde `204` sin cuerpo y **sin exigir token**.

```bash
curl -i -X OPTIONS \
  -H "Origin: http://localhost:8080" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: Authorization" \
  http://localhost:4001/censo
```

## `GET /censo?dni=<valor>`

Consulta una persona por DNI.

### Petición

| Elemento | Valor |
| --- | --- |
| Método | `GET` |
| Ruta | `/censo` |
| Parámetro de consulta | `dni=<string>`, **único** y **no vacío** (tras recortar espacios); no se admiten parámetros adicionales |
| Cabecera | `Authorization: Bearer <token>` |

**Normalización del DNI**: se aplica `trim()` y se pasa a mayúsculas antes de comparar
(por ejemplo, `  12345678z  ` equivale a `12345678Z`). Usa `--get --data-urlencode` para
codificar espacios correctamente en la URL.

### Respuesta `200 OK`

```json
{
  "total": 1,
  "personas": [
    {
      "dni": "12345678Z",
      "nombre": "Ana",
      "apellidos": "García López",
      "direccion": "Calle Mayor 12, 3ºB",
      "fechaNacimiento": "1985-04-17"
    }
  ]
}
```

- `total`: número de coincidencias (no el tamaño del censo).
- `personas`: array; cada elemento tiene exactamente los campos `dni`, `nombre`,
  `apellidos`, `direccion`, `fechaNacimiento`.
- `fechaNacimiento`: cadena en formato ISO 8601 `AAAA-MM-DD`.

**DNI sin coincidencias** (`200 OK`, no es error):

```json
{ "total": 0, "personas": [] }
```

### Ejemplos `curl`

```bash
TOKEN="<token de la consola>"

# coincidencia
curl -sS \
  -H "Authorization: Bearer $TOKEN" \
  "http://localhost:4001/censo?dni=12345678Z"

# espacios exteriores y letra minúscula (se normaliza); codificación con data-urlencode
curl -sS \
  -H "Authorization: Bearer $TOKEN" \
  --get --data-urlencode "dni= 12345678z " \
  "http://localhost:4001/censo"

# sin coincidencias -> 200 con total 0
curl -sS \
  -H "Authorization: Bearer $TOKEN" \
  "http://localhost:4001/censo?dni=00000000X"
```

## Errores

Los cuerpos de error son JSON con un único campo `error`.

| Estado | Cuerpo | Cuándo |
| --- | --- | --- |
| `401 Unauthorized` | `{ "error": "Unauthorized" }` | Falta la cabecera `Authorization` o el token no coincide. **No** se devuelven datos del censo. Se aplica solo a `GET /censo` con `dni` válido. |
| `501 Not Implemented` | `{ "error": "Not implemented" }` | `GET /censo` **sin** `dni`, con `dni` **vacío** (`dni=` o `dni=%20%20`) o con **parámetros adicionales** (por ejemplo `?dni=12345678Z&otra_cosa=valor` o `?otra_cosa=valor`). **Sin exigir token.** |
| `404 Not Found` | `{ "error": "Not found" }` | Cualquier **ruta distinta de `/censo`** o cualquier **método distinto de `GET`** (por ejemplo `POST /censo`, `PUT /censo`, `GET /otra`), salvo preflight `OPTIONS /censo`. **Sin exigir token.** |
| `204 No Content` | — | Preflight `OPTIONS /censo`. **Sin exigir token.** |

### Precedencia de errores (orden de evaluación)

1. `OPTIONS /censo` (preflight) → `204`, sin token.
2. Ruta distinta de `/censo` o método distinto de `GET` → `404`, sin token.
3. `GET /censo` sin `dni`, `dni` vacío o con parámetros adicionales → `501`, sin token.
4. `GET /censo?dni=<valor>` → autenticación → `401` o `200`.

```bash
TOKEN="<token de la consola>"

# 401 sin token
curl -i "http://localhost:4001/censo?dni=12345678Z"

# 401 con token incorrecto
curl -i -H "Authorization: Bearer token-incorrecto" \
  "http://localhost:4001/censo?dni=12345678Z"

# 501 sin dni
curl -i -H "Authorization: Bearer $TOKEN" "http://localhost:4001/censo"

# 501 con dni vacío
curl -i -H "Authorization: Bearer $TOKEN" "http://localhost:4001/censo?dni="

# 501 con parámetro adicional
curl -i -H "Authorization: Bearer $TOKEN" \
  "http://localhost:4001/censo?dni=12345678Z&otra_cosa=valor"

# 501 con parámetro no soportado
curl -i -H "Authorization: Bearer $TOKEN" "http://localhost:4001/censo?otra_cosa=valor"

# 404 ruta no soportada
curl -i -H "Authorization: Bearer $TOKEN" "http://localhost:4001/otra"

# 404 método no soportado sobre /censo
curl -i -X POST -H "Authorization: Bearer $TOKEN" \
  "http://localhost:4001/censo?dni=12345678Z"
```

## Arranque

```bash
cd censo
npm install
cp .env.example .env      # define CENSO_PORT y FRONTEND_ORIGIN
npm start                 # o `npm run dev`
```

Copia el `Censo API token:` impreso por consola. Ver `censo/README.md` para
configuración, CORS y publicación de `frontend/` como estáticos con un servidor web
externo (no desde Express).
