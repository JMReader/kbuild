# kbuild

`kbuild` es un harness portable, open-source y agnóstico a dominio para arrancar, construir, desplegar y cerrar proyectos con agentes de IA. Combina una CLI, contratos simples en Markdown/YAML, memoria Brain v2, skills, subagentes de ciclo y evals para trabajar con criterio en Devin, Claude Code, Codex y Orca.

## Instalación rápida desde GitHub

### Global

```sh
npm install -g github:JMReader/kbuild
kbuild --help
```

### Sin instalar (one-shot)

```sh
npx github:JMReader/kbuild init mi-proyecto
```

### Desarrollo local

```sh
git clone https://github.com/JMReader/kbuild.git
cd kbuild
pnpm install
pnpm build
pnpm test
```

Requiere Node.js 20 o superior.

## Uso básico

```sh
# Crear un proyecto nuevo con wizard o --config
kbuild init

# Adoptar un repo existente sin pisar SOUL.md/DESIGN.md/kbuild.yaml
kbuild import

# Evaluar skills instaladas y recomendadas para el proyecto
kbuild skills assess
kbuild skills list
kbuild skills add <skill> --stage <init|plan|build|review|deploy|close>

# Verificar gates antes de cada etapa
kbuild stage <init|plan|build|review|deploy|close> --strict

# Operar Brain v2
kbuild brain init
kbuild brain resolve
kbuild brain session --impact <zero|capture|medium|high> --topic <tema>
kbuild brain close
kbuild brain lint
kbuild brain promote --to <vault> --id <brain-id>
kbuild brain wiki-promote --topic <tema>

# Sincronizar skills UI según dependencias reales
kbuild ui-skills sync

# Auditoría del proyecto/harness
kbuild doctor

# Evals determinísticos + rúbrica de escenarios
kbuild eval --rubric
```

## Meta-skill global para agentes

Para que cualquier agente entienda cómo operar proyectos kbuild incluso antes de entrar al repo, copiá la meta-skill bundled `skills/kbuild/SKILL.md` en el directorio de skills de tu agente:

- Devin: `~/.config/devin/skills/kbuild/SKILL.md`
- Claude Code, Codex u Orca: `~/.agents/skills/kbuild/SKILL.md`

Dentro de cada proyecto, `kbuild init`/`import` también genera adaptadores locales en `.devin/`, `.claude/` y `.agents/` según `agents.targets`.

## Qué incluye

### Skills bundled

- `kbuild` — meta-skill que opera el harness y sus compuertas.
- `kbuild-brain` — memoria Brain v2, impacto de sesiones, wiki y referencias.
- `kbuild-ops` — mantenimiento seguro del harness y evals.
- `kbuild-analytics` — GA4 medible, consentido y diferido.
- `kbuild-landing-craft` — landings épicas con gate creativo y performance pública.
- `kbuild-ui-sync` — gobierno de `DESIGN.md`, catálogo `/ui` y skills UI reales.
- `kbuild-lo-simple` — simplicidad de producto, product-market fit y avance de a un paso.

### Subagentes genéricos de ciclo

`kbuild-planner`, `kbuild-creative`, `kbuild-builder-fe`, `kbuild-builder-be`, `kbuild-reviewer`, `kbuild-qa` y `kbuild-closer`.

### Brain v2

Memoria portable en Markdown con `RUMBO.md`, `TLDR.md`, `INDEX.md`, `sessions/`, `wiki/` y `references/`; política de impacto `zero/capture/medium/high`, promoción wiki por repetición 2x y lint de secretos.

### Dominio `code`

Soporta proyectos TypeScript/Node, Python, Go y Rust; integraciones esperadas con Supabase, Vercel y GA4; contratos para `DESIGN.md`, catálogo vivo `/ui`, presupuestos de performance pública y gate creativo `docs/SKETCH.md` para landings con visual craft/`vgpu`.

## Contratos y fuente de verdad

- [`SOUL.md`](SOUL.md) — identidad y propósito del proyecto.
- [`docs/CONTRACT.md`](docs/CONTRACT.md) — núcleo, Brain v2, workflows y CLI.
- [`docs/DOMAIN-CODE.md`](docs/DOMAIN-CODE.md) — estándares del dominio `code`.
- [`evals/suite.yaml`](evals/suite.yaml) — umbrales y evals determinísticos.

## Licencia

MIT. Ver [`LICENSE`](LICENSE).
