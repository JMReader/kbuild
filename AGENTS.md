# AGENTS.md — kbuild

## Cerebro del proyecto

brain: personal
project: kbuild

Este proyecto usa kbuild. Fuente de verdad: `kbuild.yaml`, `SOUL.md` y contratos en `docs/`. El cerebro se resuelve por `brain.id` mediante el registro local de la persona; nunca escribas rutas absolutas en este archivo ni en `kbuild.yaml`. Antes de construir ejecutá `kbuild stage <etapa> --strict` y al cerrar aplicá la política Brain v2.

## Orientación del proyecto

- domain: code
- archetype: cli-tool
- public_facing: true
- runtime/framework: node-ts/cli
- skills activas: kbuild (core), kbuild-brain (core), kbuild-ops (core), ponytail (core), sdd (core)
- ciclo y subagentes: init/plan → kbuild-planner + kbuild-creative; build → kbuild-builder-fe/be; review → kbuild-reviewer + kbuild-qa; deploy/close → kbuild-closer.

## Reglas operativas

- Respetá gates de `SOUL.md`, `DESIGN.md`, `docs/SKETCH.md` y catálogo `/ui` cuando apliquen.
- Usá las skills copiadas en los adaptadores del proyecto y los subagentes genéricos de `catalog/agents`.
- Cero secretos en repo o cerebro.
