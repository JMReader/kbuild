# Dominio `code` — Estándares de Arquitectura, Diseño, `/ui` y Performance (Etapa 2)

Este documento define las reglas técnicas y visuales del primer pack de dominio de `kbuild`. Cualquier proyecto con `domain: code` hereda estas compuertas según su `archetype` y `public_facing`.

---

## 1. Arquetipos soportados (`domains/code/archetypes.yaml`)

| Arquetipo | Stack default | Alternativas | Infra default | Artefactos obligatorios |
|---|---|---|---|---|
| `landing` | Astro + Tailwind | Vite, Next.js estático | Vercel + GA4 (Supabase opcional) | `SOUL.md`, `DESIGN.md`, `docs/SKETCH.md`, `/ui` |
| `webapp` | Next.js App Router + Tailwind + shadcn/ui | — | Vercel + Supabase + GA4 | `SOUL.md`, `DESIGN.md`, `/ui` |
| `tool` | Vite + Tailwind | Next.js App Router | Vercel (Supabase opcional) | `SOUL.md`, `DESIGN.md`, `/ui` |
| `backend-service` | Python (FastAPI) | Go (`chi`/`net/http`), Rust (`axum`), Node-TS (`hono`) | Supabase/Postgres | `SOUL.md` |
| `cli-tool` | Node-TS | Go, Rust, Python | Ninguna | `SOUL.md` |

---

## 2. Flujo de Landings Épicas (Gate de Boceto Creativo)

En todo proyecto `archetype: landing`, queda prohibido arrancar a maquetar secciones antes de aprobar un **boceto creativo** en `docs/SKETCH.md`:

1. **Hook de los primeros 3 segundos:** promesa en una línea, qué ve la persona al aterrizar y qué siente.
2. **Gesto visual memorable:** cuál es la escena o interacción que distingue esta landing aunque le tapes el logo (ej. escena WebGPU con `vgpu`, scroll coreografiado, tipografía cinética o micro-interacción física).
3. **Storyboard sección por sección:** arriba del pliegue → prueba real → momento interactivo → CTA único y medible.
4. **Plan de visual craft + fallback:** qué tecnología visual usa (`vgpu`, GSAP, Motion, CSS) y cómo degrada limpio en móvil, sin GPU y con `prefers-reduced-motion: reduce`.
5. **Referencias curadas:** enlaces a `references/INDEX.md` en el cerebro indicando qué se toma y qué se descarta.
6. **Compuerta (`status: approved`):** `kbuild stage build` y `kbuild doctor` verifican que `docs/SKETCH.md` exista y esté aprobado antes de avanzar a implementación.

---

## 3. Estándar de `DESIGN.md` y Catálogo `/ui`

### `DESIGN.md`
Fuente de verdad visual del repo. Debe declarar:
- Dirección visual y vínculo a `references/INDEX.md` del cerebro.
- Roles de color (fondo, superficie, texto, acento, estados semánticos) con contraste WCAG AA mínimo.
- Escala tipográfica, grilla y espaciado.
- Reglas de movimiento (duraciones, easings, reducción de movimiento).
- Estados obligatorios por componente (`default`, `hover/focus`, `loading`, `empty`, `error`).
- Decisiones descartadas (qué estilos o librerías NO entran y por qué).

### Catálogo vivo `/ui`
Todo proyecto con interfaz gráfica expone una ruta **`/ui`** (configurable en `kbuild.yaml`):
- Muestra tokens activos (paleta, tipografía, espaciado, radios) leídos desde el mismo CSS/tokens reales del proyecto.
- Muestra cada componente compartido en aislamiento con sus estados (`default`, `loading`, `empty`, `error`).
- Regla de construcción: ningún módulo crea botones, inputs, cards o modales ad-hoc sin registrar el componente compartido en `/ui` primero (`kbuild-ui-sync`).
- En producción (`public_facing: true`), `/ui` incluye `meta name="robots" content="noindex, nofollow"` para ser consultable por el equipo y agentes sin indexarse en buscadores.

---

## 4. Skills de librerías UI por proyecto (`kbuild ui-skills sync`)

`kbuild` inspecciona los manifiestos del repo (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`) y sincroniza solo las skills que corresponden a las dependencias reales del proyecto (definidas en `catalog/skills.lock.yaml`), evitando cargar contexto irrelevante:
- React / Next.js / Astro / Vite
- Tailwind CSS / shadcn/ui / Radix / Base UI
- `vgpu` (WebGPU) / GSAP / Motion / Three.js
- Supabase / Postgres
- Python / Go / Rust

---

## 5. Presupuestos de Performance Pública (`domains/code/perf-budgets.yaml`)

Cuando `project.public_facing: true`, el código debe ser **usable rápidamente** en móvil y escritorio:
- **Landing:** JS inicial <= 100 KB gzip (excluyendo chunks lazy de `vgpu`/3D), LCP <= 2.0s, CLS <= 0.05, INP <= 150ms, contenido legible sin JS (HTML estático/SSR), GA4 diferido sin bloquear el primer render.
- **Webapp:** JS inicial por ruta <= 180 KB gzip, LCP <= 2.5s, CLS <= 0.10, INP <= 200ms, skeletons en cargas asíncronas, cero secretos o PII en bundles cliente.
- **Backend público:** p95 <= 250ms en lecturas estándar, timeouts explícitos, validación de entrada en servidor y límites de tasa/autorización por recurso.
