---
name: kbuild
description: Meta-skill que opera el harness kbuild.
---
# kbuild

Operá proyectos con kbuild end-to-end: leé `kbuild.yaml`, `SOUL.md` y el `INDEX.md` del cerebro antes de actuar. Para proyectos nuevos usá `kbuild init`; para repos existentes `kbuild import`. Antes de cada etapa ejecutá `kbuild stage <etapa> --strict` y respetá gates: landing exige `docs/SKETCH.md` con `status: approved`, UI exige `DESIGN.md` y catálogo `/ui`. Despachá subagentes por rol (`planner`, `creative`, builders, reviewer, qa, closer) sin hardcodear reglas de proyecto. Al cerrar, clasificá impacto y usá `kbuild brain close` o `session`. Mantené el sistema con `kbuild doctor` y validá cambios del harness con `kbuild eval`.

## Evaluación inicial de skills con el agente

Después de `kbuild init` o `kbuild import`, corré `kbuild skills assess` antes de planificar trabajo profundo. Revisá con la persona qué skills recomendadas o ya instaladas realmente aportan al `SOUL.md`, dominio, arquetipo y stack; acordá para cada una en qué etapa del workflow se usa (`init/plan/build/review/deploy/close`) y cómo se guarda en el cerebro. Sumá solo las aprobadas con `kbuild skills add <id> --stage <etapa>`.

