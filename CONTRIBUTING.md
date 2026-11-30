# Contribuir

Este repositorio implementa el cambio OpenSpec `sistema-apoyo-mesas-electorales`. Antes de tocar código, lee `openspec/changes/sistema-apoyo-mesas-electorales/` (`proposal.md`, `design.md`, `specs/` y `tasks.md`) y `AGENTS.md`.

## Puesta en marcha

Requisitos: Node.js 22 o superior y npm 10 o superior.

```bash
cd votos && npm install
cd censo && npm install
```

Cada API es un paquete independiente con su propio `.env.example`. Copia cada uno a `.env` y define `FRONTEND_ORIGIN` con el origen exacto desde el que publicas `frontend/`:

```bash
cp votos/.env.example votos/.env
cp censo/.env.example censo/.env
```

Arranca ambas APIs con `make dev` o por separado con `npm start` dentro de cada paquete. Cada arranque imprime por consola su token; cópialo en la interfaz. El token cambia en cada reinicio.

## Flujo TDD con agentes

Cada tarea sigue un ciclo con tres roles aislados:

1. **Tests**: se escriben desde la especificación, antes de la implementación. El agente de tests no modifica el código de producción.
2. **Desarrollo**: implementa desde las especificaciones, el diseño y las tareas, sin ver los tests ni la salida de QA.
3. **QA**: ejecuta la suite y devuelve un mini informe (pass/fail, tests ejecutados, motivo y salida relevante) como parte de su salida. No se guarda en el repositorio.

Si QA falla, su salida vuelve a desarrollo. Hay un máximo de **4 iteraciones por tarea**; si se agota, se avisa al humano y la tarea queda bloqueada.

## Ramas, commits y PR

- `main` siempre en verde. Se trabaja en una rama por bloque: `dev_<nombre_del_bloque>`.
- Un commit por tarea, únicamente con QA en pass, usando Conventional Commits (`feat:`, `fix:`, `doc:`, `refactor:`, `chore:`).
- Todos los commits llevan signoff: `git commit -s`. El trailer `Signed-off-by:` es obligatorio.
- Al cerrar el bloque, con toda la suite en verde, se abre una PR con `gh pr create` contra `main` usando la plantilla de `.github/pull_request_template.md`.
- La PR se revisa y su fusión la realiza el responsable de la revisión (no se especifica el método de fusión).

## Comprobaciones antes de commitear

```bash
cd votos && npm test
cd censo && npm test
openspec validate sistema-apoyo-mesas-electorales --strict
git status
```

`git status` no debe mostrar `node_modules/`, archivos `.env`, `votos/data/votos.json` ni `coverage/`.

## Definition of Done

- Tareas del bloque marcadas y verificadas en `tasks.md`.
- `npm test` en verde en ambos paquetes, sin pruebas omitidas, y QA en pass para cada tarea.
- `openspec validate --strict` en verde.
- Flujo manual verificado desde el frontend servido como estáticos por un servidor web externo, incluidos CORS y actualización de tokens tras reinicio.
- Documentación actualizada y sin secretos versionados.
- PR revisada y fusionada por el responsable de la revisión y cambio archivado al final.
