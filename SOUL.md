# SOUL — kbuild

## Qué es
`kbuild` es un harness portable, open-source y agnóstico a dominio (CLI + contratos + skills + subagentes + memoria en cerebro + evals) para arrancar, construir, desplegar y cerrar proyectos trabajando con cualquier agente de IA.

## Qué problema resuelve
Cada proyecto nuevo con IA suele arrancar de cero: sin memoria estructurada, sin identidad ni criterios visuales, con prompts repetidos, skills dispersas por herramienta y sin forma objetiva de saber si el método realmente funciona. `kbuild` unifica la forma de trabajar en una sola fuente de verdad instalable en cualquier proyecto y portable entre Devin, Claude Code, Codex y Orca.

## Cómo funciona
1. Una CLI en TypeScript (`kbuild init` / `kbuild import`) captura la identidad del proyecto (`SOUL.md`), conecta su cerebro (Brain v2), selecciona arquetipo, stack e infra, y genera adaptadores para todos los agentes.
2. Una meta-skill (`kbuild`) guía a cualquier agente por ciclos claros (`init → plan → build → review → deploy → close`), activando las skills exactas, los subagentes por rol y las compuertas obligatorias (como boceto creativo, `DESIGN.md` y catálogo `/ui`).
3. Al cerrar cada sesión, evalúa su impacto y actualiza el cerebro (`INDEX`, `TLDR`, `sessions/`, `wiki/`, `references/`) sin ruido ni secretos.
4. Una suite de evals (`kbuild eval`) verifica que el harness y sus skills funcionen de verdad.

## Para quién
Para builders y equipos que trabajan en serio con agentes de IA en múltiples proyectos (empezando por software y escalando luego a marketing o contenido) y quieren velocidad con criterio.

## Gesto propio
- **Dogfooding real:** `kbuild` se diseña, construye, mantiene y evalúa usando `kbuild`.
- **Agnóstico de origen:** no asume carpetas privadas ni un solo agente; se adapta al flujo y cerebro de cualquiera que lo descargue.
- **Mínima fricción, máxima señal:** arranque rápido, decisiones claras, cero burocracia vacía.

## Qué NO es
- No es un framework web cerrado ni un monolito atado a un solo proveedor de IA.
- No es un reemplazo pesado de Git ni de Obsidian: se conecta encima de ellos con contratos simples en Markdown y YAML.
