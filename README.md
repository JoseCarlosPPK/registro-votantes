# Sistema de apoyo a mesas electorales

Proyecto de ejemplo para apoyar a una mesa electoral en el registro de votantes:
consultar el censo por DNI y registrar la participación (quién ha votado y cuándo),
con exportación de la participación en CSV.

Está compuesto por **tres piezas independientes**:

| Pieza                    | Directorio  | Tipo                                 | Puerto                              |
| ------------------------ | ----------- | ------------------------------------ | ----------------------------------- |
| Frontend estático        | `frontend/` | HTML, CSS y JavaScript sin framework | servido por un servidor web externo |
| API del censo (simulada) | `censo/`    | Paquete Node.js independiente        | `CENSO_PORT` (4001 por defecto)     |
| API de votos             | `votos/`    | Paquete Node.js independiente        | `VOTES_PORT` (4000 por defecto)     |

- El **frontend** (`frontend/`) es estático: no es un paquete npm y **no lo sirve Express**.
  Se publica con el servidor web estático del despliegue (su configuración queda fuera del
  repositorio). Obtiene las URLs de ambas APIs de `frontend/config.js`.
- La **API del censo** (`censo/`) simula el endpoint del ayuntamiento y expone solo
  `GET /censo?dni=...`. Es sustituible por cualquier endpoint que devuelva el mismo
  contrato.
- La **API de votos** (`votos/`) registra el voto, consulta su estado y exporta la
  participación en CSV. **No** consulta el censo ni `censo/data/censo.json`: confía en el
  DNI que recibe del frontend.
- Las dos APIs **no comparten código, configuración, tokens, datos ni `node_modules`**; se
  comunican solo por HTTP contra los contratos especificados.

## Spec-Driven Development (SDD) con OpenSpec

Este repositorio se desarrolla siguiendo **Spec-Driven Development** con **OpenSpec**:

- El comportamiento esperado vive en `openspec/changes/sistema-apoyo-mesas-electorales/`
  (propuesta, specs, diseño y tareas).
- Las especificaciones (`specs/*.md`) son la fuente de verdad del contrato observable de
  ambas APIs y del frontend.
- El trabajo se hace bloque a bloque en ramas `dev_<bloque>`, con un commit por tarea
  tras QA en pass y PR a `main` por bloque.

Comandos útiles:

```bash
openspec validate sistema-apoyo-mesas-electorales --strict
```

## Arranque con `make`

El `Makefile` orquesta el arranque de los dos servicios en paralelo, cada uno con su propio `node_modules`:

```bash
make dev
```

Equivalente a levantar `npm --prefix votos run dev` y `npm --prefix censo run dev` a la
vez con `wait`. Requiere `npm install` en `votos/` y `censo/` y definir `FRONTEND_ORIGIN`
en ambas APIs.

## 🟡 CommonJS en vez de ES Modules

> 🟡 **Advertencia**: todo el código JavaScript de las APIs (`votos/`, `censo/`) usa
> **CommonJS** (`require`/`module.exports`) en lugar de **ES Modules** (`import`/`export`).
> El frontend, en cambio, sí usa módulos nativos (`type="module"`). Unificar todo el
> proyecto en ES Modules sería una mejora recomendada (consistencia, tree-shaking, mejor
> soporte de herramientas modernas), pero no se ha hecho para mantener el ejemplo simple y
> compatible con el flujo actual.

## Documentación por pieza

- `votos/README.md` y `votos/docs/votos-api.md`
- `censo/README.md` y `censo/docs/censo-api.md`
- `frontend/README.md`
