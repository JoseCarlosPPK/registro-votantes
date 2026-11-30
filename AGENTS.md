# AGENTS.md

Guía de trabajo para agentes de IA en este repositorio. El cambio OpenSpec activo es `sistema-apoyo-mesas-electorales` (`openspec/changes/sistema-apoyo-mesas-electorales`). La fuente de verdad del comportamiento son sus especificaciones, el diseño y `tasks.md`.

## Arquitectura y límites

- `frontend/`: HTML, CSS y JavaScript estáticos. No es un paquete npm y no lo sirve Express. Se publica con un servidor web externo cuya configuración no está en el repositorio.
- `votos/`: paquete Node.js independiente con su propio `package.json`, `package-lock.json`, `node_modules`, configuración, token, datos y pruebas.
- `censo/`: paquete Node.js independiente, con las mismas reglas.
- No hay `package.json` raíz, paquete compartido, `src/shared/` ni módulo de configuración compartido. Las dos APIs no comparten código, tokens, datos ni dependencias instaladas; se comunican solo por HTTP contra los contratos especificados.
- El `Makefile` de la raíz solo orquesta el arranque (`make dev`); no es un paquete npm.
- Nunca se sirve `frontend/` desde Express.

## Roles y aislamiento (TDD)

El ciclo de cada tarea usa tres agentes aislados:

1. **Agente de tests**: lee la especificación de la tarea (incluidas las firmas de contrato definidas como requisitos) y escribe los tests unitarios y de integración/HTTP. No modifica `frontend/`, `votos/` ni `censo/`. Los nombres y firmas salen de la especificación, no de la implementación.
2. **Agente de desarrollo**: recibe las especificaciones, el diseño y las tareas, e implementa el código. No ve los tests ni la salida de QA; su criterio es el contrato especificado.
3. **Agente de QA**: ejecuta la suite de la tarea y devuelve un mini informe **como parte de su salida** (pass/fail, tests ejecutados, motivo del fallo y salida relevante del runner). No guarda el informe en el repositorio ni en disco y no corrige código.

El aislamiento es deliberado: el agente de desarrollo no ve los tests para que los tests se deriven solo de las especificaciones.

## Bucle de corrección

- Si QA falla, su salida se reenvía al agente de desarrollo.
- Hay un máximo de **4 iteraciones por tarea**.
- Si se agota el límite, se notifica al humano con la última salida de QA y la tarea queda bloqueada.
- La salida de QA no se persiste.

## Ramas y commits

- `main` siempre debe quedar verde. No se trabaja directamente sobre `main`.
- Una rama por bloque de tareas: `dev_<nombre_del_bloque>` (por ejemplo, `dev_base_proyecto`).
- Un commit por tarea, solo cuando QA da pass, con Conventional Commits (`feat:`, `fix:`, `doc:`, `refactor:` o `chore:`).
- El commit lleva **signoff**: `git commit -s`, que añade el trailer `Signed-off-by:`. El asunto identifica la tarea y el cuerpo resume qué se hizo y cómo se verificó.
- No se commitea con tests en rojo.

## Pull request

- Al terminar el bloque, si toda la suite pasa, se abre una PR a GitHub con `gh pr create` contra `main`:

  ```bash
  gh pr create --base main --head dev_<bloque> \
    --title "<tipo>: <resumen del bloque>" \
    --body-file .github/pull_request_template.md
  ```

- La descripción incluye el resumen, las tareas cubiertas, el resultado de `npm test` en `votos/` y `censo/`, el resultado de `openspec validate --strict` y la Definition of Done marcada.
- No se abre PR con tests en rojo. La revisión y la fusión las realiza el responsable de la revisión (no se especifica el método de fusión).

## Comandos

```bash
cd votos && npm install
cd censo && npm install
make dev                                   # ambas APIs en paralelo
cd votos && npm test                       # unitarias + integración
cd censo && npm test
openspec validate sistema-apoyo-mesas-electorales --strict
```

## Definition of Done

- Todas las tareas del bloque en `tasks.md` están marcadas y verificadas.
- `npm test` en verde en `votos/` y `censo/`, sin pruebas omitidas, y la salida de QA de cada tarea con pass.
- `openspec validate --strict` en verde.
- Flujo manual verificado desde `frontend/` servido como estáticos por un servidor web externo, incluidos CORS y actualización de tokens tras reinicio.
- Documentación actualizada (`votos/README.md`, `censo/README.md`, `frontend/`, `votos/docs/`, `censo/docs/`).
- Sin secretos ni `votos/data/votos.json` versionados.
- PR revisada y fusionada por el responsable de la revisión.
- Cambio archivado con `openspec archive` al final del trabajo.
