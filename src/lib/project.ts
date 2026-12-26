import fs from 'node:fs';
import path from 'node:path';
import type { ArchetypeConfig, KbuildManifest } from '../types.js';
import { loadYaml } from './yaml.js';
import { pkgPath } from './paths.js';
import { renderTemplate } from './templates.js';

export function loadManifest(dir: string): KbuildManifest {
  const file = path.join(dir, 'kbuild.yaml');
  if (!fs.existsSync(file)) throw new Error(`No existe kbuild.yaml en ${dir}`);
  return loadYaml<KbuildManifest>(file);
}
export function archetypes(): Record<string, ArchetypeConfig> {
  return loadYaml<{ archetypes: Record<string, ArchetypeConfig> }>(pkgPath('domains', 'code', 'archetypes.yaml')).archetypes;
}
export function archetypeFor(manifest: KbuildManifest): ArchetypeConfig {
  const a = archetypes()[manifest.project.archetype];
  if (!a) throw new Error(`Arquetipo desconocido: ${manifest.project.archetype}`);
  return a;
}
export function writeTemplateIfMissing(file: string, template: string, vars: Record<string, string>) {
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, renderTemplate(template, vars));
  }
}
export function defaultVars(manifest: KbuildManifest): Record<string, string> {
  return {
    project_name: manifest.project.name,
    what_is: `${manifest.project.name} es un proyecto gestionado con kbuild.`,
    problem: 'Pendiente de definir con precisión.',
    how_it_works: '1. Define identidad. 2. Construye en ciclos verificables. 3. Consolida memoria.',
    audience: 'Usuarios del proyecto.',
    gesture: 'Pendiente de definir.',
    not_is: 'No es una solución genérica sin identidad propia.',
    visual_direction: 'Pendiente de definir.',
    typography_grid: 'Sistema tipográfico base, grilla de 8px y espaciado consistente.',
    motion_visual_craft: 'Movimiento breve, funcional y reversible.',
    discarded_decisions: 'Pendiente de registrar.',
    ui_catalog_route: manifest.artifacts.ui_catalog_route ?? '/ui',
    hook: 'Pendiente de definir.',
    visual_gesture: 'Pendiente de definir.',
    storyboard: 'Pendiente de definir sección por sección.',
    visual_craft: manifest.stack.visual_craft.join(', ') || 'CSS/motion liviano',
    visual_fallback: 'contenido estático legible, sin dependencia de GPU ni animación',
    copy_tone: 'Claro, directo y humano.',
    references_take: 'Pendiente de curaduría.',
    references_discard: 'Pendiente de curaduría.'
  };
}
export function scaffoldArtifacts(dir: string, manifest: KbuildManifest, force = false, overrides: Record<string, string> = {}): string[] {
  const written: string[] = [];
  const a = archetypeFor(manifest);
  const vars = { ...defaultVars(manifest), ...overrides };
  const write = (rel: string | null, template: string) => {
    if (!rel) return;
    const file = path.join(dir, rel);
    if (force || !fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, renderTemplate(template, vars));
      written.push(rel);
    }
  };
  write(manifest.artifacts.soul, pkgPath('domains', 'code', 'templates', 'SOUL.md.tmpl'));
  if (a.has_ui) write(manifest.artifacts.design ?? 'DESIGN.md', pkgPath('domains', 'code', 'templates', 'DESIGN.md.tmpl'));
  if (a.requires_creative_sketch) write(manifest.artifacts.creative_sketch ?? 'docs/SKETCH.md', pkgPath('domains', 'code', 'templates', 'SKETCH.md.tmpl'));
  if (a.has_ui) {
    const framework = manifest.stack.framework;
    let rel = 'public/ui/index.html'; let template = pkgPath('domains', 'code', 'templates', 'ui-catalog', 'vite-ui.html.tmpl');
    if (framework.startsWith('nextjs')) { rel = 'app/ui/page.tsx'; template = pkgPath('domains', 'code', 'templates', 'ui-catalog', 'next-page.tsx.tmpl'); }
    if (framework === 'astro') { rel = 'src/pages/ui.astro'; template = pkgPath('domains', 'code', 'templates', 'ui-catalog', 'astro-page.astro.tmpl'); }
    const file = path.join(dir, rel);
    if (force || !fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, renderTemplate(template, vars)); written.push(rel); }
  }
  return written;
}
export function uiCatalogExists(dir: string): boolean {
  return ['app/ui/page.tsx', 'app/ui/page.jsx', 'app/ui/page.js', 'src/app/ui/page.tsx', 'src/app/ui/page.jsx', 'src/app/ui/page.js', 'src/pages/ui.astro', 'pages/ui.astro', 'public/ui/index.html', 'ui/index.html'].some((rel) => fs.existsSync(path.join(dir, rel)));
}
export function makeManifest(input: any): KbuildManifest {
  const arch = archetypes()[input.project?.archetype ?? input.archetype ?? 'webapp'] ?? archetypes().webapp;
  const archetype = input.project?.archetype ?? input.archetype ?? 'webapp';
  const runtime = input.stack?.runtime ?? arch.default_runtime;
  const framework = input.stack?.framework ?? arch.frameworks?.default ?? arch.frameworks_by_runtime?.[runtime]?.[0] ?? 'cli';
  const name = input.project?.name ?? input.name ?? 'Nuevo proyecto';
  const slug = input.project?.slug ?? input.slug ?? name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const hasUi = arch.has_ui;
  return {
    schema_version: 1,
    project: { name, slug, domain: input.project?.domain ?? 'code', archetype, public_facing: input.project?.public_facing ?? arch.default_public_facing },
    brain: { id: input.brain?.id ?? 'local', project: input.brain?.project ?? slug, session_policy: input.brain?.session_policy ?? 'strict', ...(input.brain?.path ? { path: input.brain.path } : {}) },
    artifacts: {
      soul: 'SOUL.md', design: hasUi ? 'DESIGN.md' : null, ui_catalog_route: hasUi ? '/ui' : null,
      creative_sketch: arch.requires_creative_sketch ? 'docs/SKETCH.md' : null
    },
    stack: {
      runtime, framework, ui_libs: input.stack?.ui_libs ?? arch.default_ui_libs,
      visual_craft: input.stack?.visual_craft ?? [], infra: { ...arch.default_infra, ...(input.stack?.infra ?? {}) }
    },
    agents: { targets: input.agents?.targets ?? ['devin', 'claude', 'codex', 'orca'] },
    skills: { core: input.skills?.core ?? ['kbuild', 'kbuild-brain', 'kbuild-ops', 'ponytail', 'sdd'], domain: input.skills?.domain ?? arch.default_skills, ui_detected: input.skills?.ui_detected ?? [] }
  };
}
