# Contrato del Núcleo — `kbuild` (Etapa 1)

Este documento fija los contratos fundacionales de `kbuild` antes de escribir código. Todo el núcleo es **agnóstico a código** (para sumar luego dominios como `marketing` o `content`) y **agnóstico de máquina/persona** (cualquiera puede instalarlo sin depender de carpetas privadas).

---

## 1. Manifiesto del Proyecto (`kbuild.yaml`)

Vive en la raíz del proyecto como única fuente de verdad. De acá se generan los adaptadores de agentes (`AGENTS.md`, `CLAUDE.md`, `.devin/`, `.claude/`, `.agents/`) y contra esto validan `kbuild doctor` y `kbuild eval`.

```yaml
schema_version: 1

project:
  name: "Nombre visible"
  slug: "mi-proyecto"
  domain: "code"                # code | marketing | content (extensible)
  archetype: "landing"          # según dominio: landing | webapp | tool | backend-service | cli-tool
  public_facing: true           # activa presupuestos de performance, SEO/GEO y analytics

brain:
  id: "mi-cerebro"              # ID portable registrado en el registro local (o "local" si vive dentro del repo)
  project: "mi-proyecto"        # opcional si el cerebro es 1:1 con este proyecto
  session_policy: "strict"      # strict (default) | verbose

artifacts:
  soul: "SOUL.md"               # obligatorio en todos los dominios
  design: "DESIGN.md"           # obligatorio en proyectos con UI
  ui_catalog_route: "/ui"       # obligatorio en proyectos con UI
  creative_sketch: "docs/SKETCH.md"  # gate obligatorio en landings antes de codear

stack:                          # bloque del dominio `code`
  runtime: "node-ts"            # node-ts | python | go | rust
  framework: "astro"            # astro | vite | nextjs-static | nextjs-app | fastapi | gin | axum | cli
  ui_libs: ["tailwindcss", "shadcn"]
  visual_craft: ["vgpu"]        # opcional: vgpu, gsap, motion, three
  infra:
    hosting: "vercel"           # vercel | fly | railway | self-hosted | none
    database: "supabase"        # supabase | postgres | sqlite | none
    analytics: "ga4"            # ga4 | posthog | none

agents:
  targets: ["devin", "claude", "codex", "orca"]

skills:
  core: ["kbuild", "kbuild-brain", "kbuild-ops", "ponytail", "sdd"]
  domain: []                    # resueltas según dominio, runtime e infra
  ui_detected: []               # sincronizadas por `kbuild ui-skills sync`
```

### Regla de portabilidad
- `kbuild.yaml` y `AGENTS.md` **nunca** guardan rutas absolutas (`/Users/...`, `C:\...`).
- El mapeo `brain.id → ruta física en disco` vive en el registro local del usuario (`~/.kbuild/brains.yaml`), con compatibilidad directa de lectura/escritura sobre conectores existentes (como `~/.cerebro/brains.yaml`).
- Si alguien elige una carpeta suelta dentro del propio proyecto (`./.brain`), `brain.id: "local"` y `brain.path: "./.brain"` (relativa) funciona sin registro global.

---

## 2. Contrato de Cerebro v2 (`kbuild-brain`)

`kbuild` introduce **Brain v2**, un formato limpio y portable en Markdown (compatible con Obsidian, Git y cualquier editor) que se conecta encima de vaults existentes sin romperlos.

### 2.1 Estructura estándar de un proyecto en Brain v2

Ya sea un vault dedicado 1:1 o una carpeta `projects/<project>/` dentro de un cerebro multiproyecto:

```text
<proyecto-en-cerebro>/
├── RUMBO.md           # Qué es, qué problema resuelve, dirección (3 frases: Es / Viene / Va) + link a SOUL.md
├── TLDR.md            # Snapshot humano de lo que importa HOY (20–30 líneas; se reescribe, no se apila)
├── INDEX.md           # Handoff técnico activo (~30 líneas: rama, PR, verificación, bloqueos, próximo paso, links a repo)
├── sessions/          # Historia fechada: YYYY-MM-DD-<tema>.md (evidencia, qué y cómo se hizo, links)
├── wiki/              # Conocimiento durable (>30 días)
│   ├── INDEX.md       # Índice de páginas wiki y qué pregunta responde cada una
│   └── <tema>.md
├── references/        # Referencias visuales y creativas curadas del proyecto
│   ├── INDEX.md       # Moodboard, referentes, qué tomar, qué descartar, autoría/permisos
│   └── assets/        # Capturas o muestras livianas (siempre bajo límite de tamaño)
├── notes/             # Minutas, borradores, research crudo (opcional)
└── inbox/             # Capturas rápidas al vuelo sin clasificar (opcional)
```

*(Si el cerebro conectado usa un layout plano existente —por ejemplo `personal/projects/<slug>.md`—, el adaptador lee su `.brain-config` y respeta su layout sin migrar a la fuerza, aplicando las mismas reglas de contenido y calidad).*

### 2.2 Frontera Repo vs. Cerebro

| Vive en el **Repo** *(cómo funciona)* | Vive en el **Cerebro** *(porqué, estado y criterio)* |
|---|---|
| `kbuild.yaml`, `SOUL.md`, `DESIGN.md`, `docs/SKETCH.md` | `RUMBO.md` (norte y alcance), `TLDR.md` (foto actual), `INDEX.md` (handoff activo) |
| Specs SDD, ADRs, contratos API, esquemas DB, runbooks | `sessions/` (historia verificada con links a PRs, commits y deploys) |
| Código, catálogo `/ui`, tests y evals | `wiki/` (reglas de negocio, porqués durables, trampas aprendidas) |
| Skills y subagentes del proyecto | `references/` (referencias visuales, inspiración curada, criterios estéticos) |

**Reglas duras:**
1. El cerebro **enlaza** a los docs del repo; nunca duplica documentación técnica que caduca.
2. **Cero secretos, tokens, `.env`, PII ni logs crudos** en el cerebro (validado por linter automático antes de cerrar).
3. `TLDR.md` e `INDEX.md` se **reescriben** retirando lo vencido — nunca crecen como un log infinito.

### 2.3 Política de Wiki: cuándo crear y cuándo actualizar

La wiki responde preguntas que seguirán importando dentro de **30 días o más** y que **no** son documentación técnica propia del repo.

**Cuándo CREAR una página en `wiki/`:**
- Reglas de negocio, glosario de dominio o restricciones externas (ej. permisos, límites de proveedores, modelo comercial).
- Razonamiento profundo de una decisión estructural ("por qué elegimos X sobre Y y bajo qué condición revertirlo").
- Aprendizajes técnicos o visuales reusables que evitarían volver a chocar con la misma pared (ej. patrón de RLS en Supabase, trampa de WebGPU en mobile, taxonomía de eventos GA4).
- Hallazgos de usuarios, entrevistas o auditorías que guían el producto.

**Cuándo ACTUALIZAR una página existente en `wiki/`:**
1. **Cambio o reversión de decisión:** se modifica la página vigente y se anota fecha y motivo (nunca dejar contradicciones silenciosas).
2. **Nueva evidencia o restricción:** una sesión descubre un borde, límite o comportamiento nuevo sobre un tema ya documentado.
3. **Regla de repetición (2x):** si una misma pregunta, duda o fricción aparece en **dos sesiones distintas**, se promueve de `sessions/` a `wiki/` y se enlaza en `wiki/INDEX.md`.

**Qué NUNCA va en `wiki/`:**
- Estado actual de tareas o PRs → va en `INDEX.md` / `TLDR.md`.
- Contratos de código, endpoints o setup local → van en el repo y se enlazan desde `INDEX.md`.
- Diarios de lo que pasó hoy → van en `sessions/`.

### 2.4 Política de Impacto de Sesiones

Toda sesión que termina se clasifica antes de escribir en el cerebro:

| Nivel | Qué pasó | Qué escribe en el cerebro |
|---|---|---|
| **Alto** | Nace o cambia `SOUL.md`, `DESIGN.md` o `SKETCH.md`; se cierra un hito/PR importante; deploy a prod; decisión estructural; aprendizaje durable. | Crea/actualiza nota en `sessions/` + actualiza `TLDR.md` e `INDEX.md` + actualiza `RUMBO.md` si cambió dirección + crea/actualiza `wiki/` si aplica + actualiza `references/` si se curaron referentes visuales. |
| **Medio** | Avance parcial que deja trabajo abierto para retomar en otro agente/día; aparece un bloqueo real o cambia prioridad. | Actualiza `INDEX.md` (y `TLDR.md` si cambia el foco). Solo abre sesión si el handoff requiere contexto detallado. |
| **Captura** | Idea suelta, referencia visual rápida, link o to-do futuro. | Escribe en `inbox/` o `references/INDEX.md` (o checklist del proyecto) sin alterar estado ni `INDEX.md`. |
| **Cero** | Preguntas puntuales, debugging local sin cambio de decisión, pruebas descartadas, chequeos solo lectura. | **No toca el cerebro.** |

---

## 3. Ciclos de Trabajo (Agnósticos) y Subagentes

El flujo es universal para cualquier dominio; cada dominio inyecta sus propias compuertas (*gates*):

| Fase | Objetivo universal | Compuertas en dominio `code` | Subagente responsable |
|---|---|---|---|
| **1. `init`** | Definir identidad, problema, cerebro y configuración. | `kbuild.yaml` + `SOUL.md` + cerebro vinculado + adaptadores de agentes. | `planner` |
| **2. `plan`** | Acordar alcance verificable y dirección creativa. | Plan corto o spec **SDD**. Si es `landing`: **boceto creativo (`docs/SKETCH.md`) aprobado** + `DESIGN.md` + `references/` antes de codear. | `planner` + `creative-designer` |
| **3. `build`** | Construir el cambio mínimo completo (`ponytail`). | Componentes compartidos en **`/ui`**, features según stack (TS/Python/Go/Rust), Supabase/DB, GA4, `vgpu`/motion si aplica. | `builder-fe` / `builder-be` |
| **4. `review`** | Auditar calidad, seguridad, experiencia y velocidad. | Code review + seguridad + mejora visual/UX + tests/Playwright + verificación de `/ui` + presupuesto de performance si `public_facing: true`. | `reviewer` + `qa-verifier` |
| **5. `deploy`** | Publicar y comprobar en real. | Deploy (Vercel u otro), migraciones/RLS (Supabase), smoke test móvil/desktop y verificación de GA4. | `release-closer` |
| **6. `close`** | Consolidar memoria y limpiar entorno. | Clasificar impacto de sesión → actualizar `sessions/`, `INDEX`, `TLDR`, `wiki/` (si aplica) y `references/` + limpiar procesos/worktrees. | `release-closer` |

*(Los subagentes son 100% genéricos: reciben contexto y reglas específicas de cada proyecto leyendo `kbuild.yaml`, `SOUL.md` y `DESIGN.md`, nunca con reglas de un proyecto hardcodeadas).*

---

## 4. Meta-skill `kbuild` (Fricción cero para agentes)

`kbuild` incluye su propia **meta-skill `kbuild`** (instalable globalmente una vez y presente en cada proyecto) para que cualquier agente (Devin, Claude Code, Codex u Orca) sepa usar el harness de forma nativa:
- Si el usuario dice *"arranquemos un proyecto nuevo con kbuild"*, el agente guía las preguntas en lenguaje natural y ejecuta `kbuild init --config ...` sin que el usuario pelee con flags.
- Al entrar a un proyecto existente, lee `kbuild.yaml`, `SOUL.md` y `INDEX.md` del cerebro, detecta en qué fase está el trabajo y carga solo las skills y subagentes de esa fase.
- Hace cumplir los gates automáticamente (ej. bloquea codear una landing si no hay `docs/SKETCH.md` aprobado; recuerda `/ui` antes de crear componentes sueltos; aplica la política de impacto y wiki al cerrar).

---

## 5. Flujo de la CLI: `kbuild init` y `kbuild import`

Diseñada para completarse en **< 2 minutos** con defaults inteligentes, usable interactivamente (`kbuild init`), por flags/archivo (`kbuild init --config init.json`) o asistida por la meta-skill `kbuild`.

### Bloque 1 — Identidad y Dominio
1. **Nombre del proyecto** (y `slug` sugerido).
2. **Dominio:** `code` *(default; extensible a `marketing`, `content`, etc.)*.
3. **Arquetipo** *(en dominio `code`)*:
   - `landing` — Sitio público de alto impacto *(activa gate de boceto creativo)*
   - `webapp` — App full-stack *(default: Next.js App Router + Tailwind + shadcn + Supabase)*
   - `tool` — Herramienta interna / dashboard / MVP rápido
   - `backend-service` — API, worker, servicio o agente *(Python / Go / Rust / Node-TS)*
   - `cli-tool` — Herramienta de línea de comandos *(Node-TS / Go / Rust / Python)*
4. **¿Es de cara al público?** *(default: `Sí` en `landing`/`webapp`, `No` en `tool`)* → activa presupuesto de performance rápida, SEO/GEO y analytics.

### Bloque 2 — El Alma (`SOUL.md`, obligatorio)
5. **¿Qué es?** *(1–2 líneas)*
6. **¿Qué problema concreto resuelve y para quién?**
7. **¿Cómo funciona?** *(resumen en 3 pasos o 1 párrafo)*
8. **Gesto propio / personalidad:** *(qué lo distingue aunque le tapes el logo; permite marcar `draft`, pero `kbuild doctor` alerta antes de entrar a `build`)*.

### Bloque 3 — Cerebro (Totalmente abierto y portable)
9. **¿Cómo conectamos la memoria de este proyecto?**
   - **Opción A — Proyecto dentro de un cerebro existente:** elegir un `id` registrado (detecta `~/.kbuild/brains.yaml` y, si existe, `~/.cerebro/brains.yaml`) + nombre de proyecto.
   - **Opción B — Crear un cerebro nuevo:** indicar `id` + elegir destino (dentro de un directorio base o **cualquier carpeta random** en disco, ej. `./.brain` o `/ruta/que/elijas`). Crea estructura Brain v2 y lo registra si está fuera del repo.
   - **Opción C — Vincular una carpeta/vault random ya existente:** elegir cualquier ruta local existente, asignarle un `id` (o `"local"` si es interna) y conectarlo sin pisar archivos.

### Bloque 4 — Stack, Infra y Diseño *(solo dominio `code`, con defaults)*
10. **Lenguaje / Stack base:**
    - `landing`: **Astro** *(default rápido)* | **Vite** | **Next.js estático** + **¿Usa `vgpu` / escena visual pesada?** *(Sí/No)*.
    - `webapp`: **Next.js (App Router) + Tailwind + shadcn/ui** *(default, editable)*.
    - `tool`: **Vite** *(default)* | **Next.js**.
    - `backend-service` / `cli-tool`: elegir runtime **Python** | **Go** | **Rust** | **Node-TS** *(y framework opcional)*.
11. **Infraestructura:**
    - Hosting: **Vercel** *(default en web)* | `fly` | `railway` | `self-hosted` | `none`.
    - Base de datos / Auth: **Supabase** *(default en `webapp`)* | `postgres` | `sqlite` | `none`.
    - Analytics: **GA4** *(default si `public_facing: true`)* | `posthog` | `none`.
12. **Diseño y `/ui`** *(si el arquetipo tiene UI)*:
    - Siembra **`DESIGN.md`** + carpeta **`references/`** en el cerebro + scaffold de la ruta **`/ui`**.
    - *(Si `landing`)* Crea **`docs/SKETCH.md`** y activa el gate de boceto creativo previo.
    - *(Opcional)* Links o notas iniciales de referencias visuales.

### Bloque 5 — Agentes y Skills
13. **Agentes objetivo:** `Devin`, `Claude Code`, `Codex`, `Orca` *(todos activos por default)*.
14. **Vista previa de skills a activar** (core + runtime + infra + UI libs) → confirmación final.

### Salida al finalizar `kbuild init`
- Genera en el repo: `kbuild.yaml`, `SOUL.md`, `DESIGN.md` (si aplica), `docs/SKETCH.md` (si landing), scaffold `/ui` (si aplica), `AGENTS.md`, `CLAUDE.md`, y adaptadores `.devin/`, `.claude/`, `.agents/`.
- Inicializa/vincula en el cerebro: `RUMBO.md`, `TLDR.md`, `INDEX.md`, `sessions/`, `wiki/INDEX.md`, `references/INDEX.md` (o respeta el layout del cerebro conectado).
- Imprime el **prompt listo para arrancar** en cualquier agente usando la meta-skill `kbuild`.

*(El comando hermano `kbuild import` recorre los mismos bloques sobre un repo existente, auto-detectando runtime, framework y librerías UI desde `package.json`, `pyproject.toml`, `go.mod` o `Cargo.toml`, sin sobrescribir archivos propios).*
