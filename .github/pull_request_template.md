## Resumen

<!-- Qué hace este bloque y por qué. -->

## Tareas cubiertas

<!-- Enlaza o enumera las tareas de openspec/changes/sistema-apoyo-mesas-electorales/tasks.md. -->

- [ ] ...

## Verificación

- [ ] `cd votos && npm test` en verde (unitarias e integración, sin omitidas)
- [ ] `cd censo && npm test` en verde (unitarias e integración, sin omitidas)
- [ ] `openspec validate sistema-apoyo-mesas-electorales --strict` en verde
- [ ] Flujo manual verificado desde `frontend/` servido por un servidor web externo
- [ ] CORS comprobado y tokens actualizados tras reiniciar las APIs

## Definition of Done

- [ ] Todas las tareas del bloque están marcadas y verificadas
- [ ] QA en pass para cada tarea (salida no persistida)
- [ ] Documentación actualizada (`README.md`, `docs/`, `frontend/`)
- [ ] Sin secretos ni `votos/data/votos.json` versionados
- [ ] Rama del bloque limpia y lista para revisión y fusión (el método de fusión lo decide el responsable)

## Notas para la revisión

<!-- Riesgos, decisiones o puntos de atención. -->
