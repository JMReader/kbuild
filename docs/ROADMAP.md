# Roadmap de construcción — `kbuild`

- [x] **Etapa 1 — Contratos del Núcleo y Cerebro v2** (`docs/CONTRACT.md`, dogfooding inicial con `kbuild.yaml` y `SOUL.md`)
- [x] **Etapa 2 — Dominio `code`:** arquetipos (TS/Python/Go/Rust), `DESIGN.md`, estándar `/ui`, boceto creativo de landings (`vgpu`), presupuestos de performance pública e infra (Vercel + Supabase + GA4)
- [x] **Etapa 3 — Skills y Subagentes:** meta-skill `kbuild`, `kbuild-brain`, `kbuild-ops`, `kbuild-analytics`, `kbuild-landing-craft`, `kbuild-ui-sync`, catálogo versionado (inc. Rust/Go/Python/UI libs) y generador de subagentes para Devin/Claude/Codex/Orca
- [x] **Etapa 4 — CLI `kbuild` en TypeScript:** `init`, `import`, `stage`, `brain`, `ui-skills sync`, `doctor` + tests unitarios e integración
- [x] **Etapa 5 — Sistema de Evals (`kbuild eval`):** evals determinísticos, routing de skills, disciplina de Brain v2 (impacto + wiki), performance y golden tasks
- [ ] **Etapa 6 — Piloto real y migración:** adoptar `kbuild` en un proyecto real + conectar y migrar el proto-harness de `~/cerebros`
