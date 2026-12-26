import fs from 'node:fs';
import path from 'node:path';
import { renderTemplate } from './templates.js';
import { pkgPath } from './paths.js';
import { findBrain, registerBrain } from './registry.js';
import type { BrainEntry, Impact, KbuildManifest } from '../types.js';

export interface BrainResolution { root: string; projectRoot: string; entry: BrainEntry; layout: string }
const tmpl = (name: string) => pkgPath('domains', 'code', 'templates', 'brain', name);
const writeIfMissing = (file: string, text: string) => { if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); } };

export function resolveBrain(manifest: KbuildManifest, projectDir: string, registryFile?: string): BrainResolution {
  const id = manifest.brain.id;
  let entry = findBrain(id, registryFile);
  if (manifest.brain.path) entry = { id, path: manifest.brain.path, layout: entry?.layout ?? 'single' };
  if (!entry) throw new Error(`No se encontró brain.id '${id}' en el registro`);
  const root = path.isAbsolute(entry.path) ? entry.path : path.resolve(projectDir, entry.path);
  const layout = entry.layout ?? (id === 'local' || fs.existsSync(path.join(root, 'RUMBO.md')) ? 'single' : 'projects');
  const projectRoot = layout === 'projects' && manifest.brain.project ? path.join(root, 'projects', manifest.brain.project) : root;
  return { root, projectRoot, entry, layout };
}

export function initBrain(options: { root: string; id: string; project: string; layout?: string; projectName?: string; registryFile?: string; noRegister?: boolean }): BrainResolution {
  const layout = options.layout ?? 'single';
  const root = path.resolve(options.root);
  const projectRoot = layout === 'projects' ? path.join(root, 'projects', options.project) : root;
  fs.mkdirSync(projectRoot, { recursive: true });
  for (const d of ['sessions', 'wiki', 'references', 'notes', 'inbox']) fs.mkdirSync(path.join(projectRoot, d), { recursive: true });
  fs.mkdirSync(path.join(projectRoot, 'references', 'assets'), { recursive: true });
  const vars = { brain_id: options.id, project: options.project, project_name: options.projectName ?? options.project, layout, what_is: 'Proyecto gestionado con kbuild.', comes_from: 'Inicialización del proyecto.', going_to: 'Próximo hito verificable.', references_take: 'Pendiente de curaduría.', references_discard: 'Pendiente de curaduría.' };
  writeIfMissing(path.join(root, '.brain-config.yaml'), renderTemplate(tmpl('BRAIN-CONFIG.yaml.tmpl'), vars));
  writeIfMissing(path.join(projectRoot, 'RUMBO.md'), renderTemplate(tmpl('RUMBO.md.tmpl'), vars));
  writeIfMissing(path.join(projectRoot, 'TLDR.md'), renderTemplate(tmpl('TLDR.md.tmpl'), vars));
  writeIfMissing(path.join(projectRoot, 'INDEX.md'), renderTemplate(tmpl('INDEX.md.tmpl'), vars));
  writeIfMissing(path.join(projectRoot, 'wiki', 'INDEX.md'), renderTemplate(tmpl('WIKI-INDEX.md.tmpl'), vars));
  writeIfMissing(path.join(projectRoot, 'references', 'INDEX.md'), renderTemplate(tmpl('REFERENCES-INDEX.md.tmpl'), vars));
  const entry = { id: options.id, path: root, layout };
  if (!options.noRegister && options.registryFile) registerBrain(entry, options.registryFile);
  return { root, projectRoot, entry, layout };
}

export function classifyImpact(input: string): Impact {
  const s = input.toLowerCase();
  if (/\b(zero|cero)\b/.test(s)) return 'zero';
  if (/capture|captura|idea suelta|link rápido/.test(s)) return 'capture';
  if (/high|alto|deploy|hito|soul|design|sketch|decisión estructural/.test(s)) return 'high';
  return 'medium';
}

export function wikiNeedsPromotion(projectRoot: string, topic: string): boolean {
  const dir = path.join(projectRoot, 'sessions');
  if (!fs.existsSync(dir)) return false;
  const needle = topic.toLowerCase();
  const hits = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).filter((f) => fs.readFileSync(path.join(dir, f), 'utf8').toLowerCase().includes(needle));
  return hits.length >= 2;
}

function upsertLastSession(file: string, title: string, lines: string[]): void {
  if (!fs.existsSync(file)) return;
  const start = '<!-- kbuild:last-session -->';
  const end = '<!-- /kbuild:last-session -->';
  const inner = `${start}\n${lines.join('\n')}\n${end}`;
  const text = fs.readFileSync(file, 'utf8');
  const pattern = /<!-- kbuild:last-session -->[\s\S]*?<!-- \/kbuild:last-session -->/;
  const next = pattern.test(text) ? text.replace(pattern, inner) : `${text.trimEnd()}\n\n## ${title}\n\n${inner}\n`;
  fs.writeFileSync(file, next);
}

export function writeSession(options: { projectRoot: string; brainId: string; project: string; topic: string; impact?: Impact | string; agent?: string; body?: string; withSession?: boolean; nextStep?: string }): { written: boolean; file?: string; impact: Impact; updatedFiles: string[] } {
  const impact = (['zero', 'capture', 'medium', 'high'].includes(String(options.impact)) ? options.impact : classifyImpact(`${options.impact ?? ''} ${options.body ?? ''}`)) as Impact;
  const updatedFiles: string[] = [];
  if (impact === 'zero') return { written: false, impact, updatedFiles };
  const date = new Date().toISOString().slice(0, 10);
  if (impact === 'capture') {
    const inbox = path.join(options.projectRoot, 'inbox');
    fs.mkdirSync(inbox, { recursive: true });
    const file = path.join(inbox, `${date}-${slugify(options.topic)}.md`);
    fs.writeFileSync(file, `# ${options.topic}\n\n${options.body ?? ''}\n`);
    return { written: true, file, impact, updatedFiles };
  }
  const nextStep = options.nextStep ?? 'Definir próximo paso.';
  const indexFile = path.join(options.projectRoot, 'INDEX.md');
  upsertLastSession(indexFile, 'Último handoff kbuild', [`- Fecha: ${date}`, `- Tema: ${options.topic}`, `- Impacto: ${impact}`, `- Próximo paso: ${nextStep}`]);
  updatedFiles.push(indexFile);
  if (impact === 'high') {
    const tldrFile = path.join(options.projectRoot, 'TLDR.md');
    upsertLastSession(tldrFile, 'Último hito kbuild', [`- ${date}: ${options.topic}. Próximo paso: ${nextStep}`]);
    updatedFiles.push(tldrFile);
  }
  const shouldWrite = impact === 'high' || Boolean(options.body) || Boolean(options.withSession);
  if (!shouldWrite) return { written: false, impact, updatedFiles };
  const vars = { brain_id: options.brainId, project_slug: options.project, date, agent: options.agent ?? 'unknown', impact, topic: options.topic, what_done: options.body ?? 'Avance parcial registrado en INDEX.md.', how_done: 'Ver commits y diff del repo.', verification: 'Pendiente de evidencia.', decisions: 'Sin decisiones nuevas registradas.', wiki_references: 'Ninguna.', next_step: nextStep };
  let file = path.join(options.projectRoot, 'sessions', `${vars.date}-${slugify(options.topic)}.md`);
  if (fs.existsSync(file)) file = path.join(options.projectRoot, 'sessions', `${vars.date}-${slugify(options.topic)}-${Date.now()}.md`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, renderTemplate(tmpl('SESSION.md.tmpl'), vars));
  return { written: true, file, impact, updatedFiles };
}
function slugify(s: string) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sesion'; }

export function promoteToWiki(options: { projectRoot: string; topic: string; question?: string; rule?: string; evidence?: string }): string {
  const slug = slugify(options.topic);
  const file = path.join(options.projectRoot, 'wiki', `${slug}.md`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const vars = { topic: options.topic, date: new Date().toISOString().slice(0, 10), supersedes: '', question: options.question ?? `¿Qué conviene recordar sobre ${options.topic}?`, rule: options.rule ?? 'Documentar la regla durable aquí.', evidence: options.evidence ?? 'Ver sesiones enlazadas.' };
  fs.writeFileSync(file, renderTemplate(tmpl('WIKI-PAGE.md.tmpl'), vars));
  const index = path.join(options.projectRoot, 'wiki', 'INDEX.md');
  const row = `| [${options.topic}](${slug}.md) | ${vars.question} | ${vars.date} |\n`;
  if (!fs.existsSync(index)) fs.writeFileSync(index, `# Wiki\n\n| Página | Pregunta que responde | Actualizada |\n|---|---|---|\n${row}`);
  else if (!fs.readFileSync(index, 'utf8').includes(`${slug}.md`)) fs.appendFileSync(index, row);
  return file;
}

const secretPatterns = [
  /ghp_[A-Za-z0-9_]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/, /sk-[A-Za-z0-9_-]{20,}/, /xoxb-[A-Za-z0-9-]{10,}/,
  /AIza[0-9A-Za-z_-]{20,}/, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/
];
export function lintBrain(root: string): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const required = ['.brain-config.yaml', 'RUMBO.md', 'TLDR.md', 'INDEX.md', 'sessions', 'wiki/INDEX.md', 'references/INDEX.md'];
  for (const rel of required) {
    if (rel === '.brain-config.yaml' && (fs.existsSync(path.join(root, rel)) || fs.existsSync(path.join(path.dirname(root), rel)) || fs.existsSync(path.join(path.dirname(path.dirname(root)), rel)))) continue;
    if (!fs.existsSync(path.join(root, rel))) errors.push(`falta ${rel}`);
  }
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) { if (!['node_modules', '.git'].includes(ent.name)) walk(p); continue; }
      const size = fs.statSync(p).size;
      if (size > 49 * 1024 * 1024) errors.push(`archivo >49MB: ${p}`);
      else if (size < 5 * 1024 * 1024) {
        const text = fs.readFileSync(p, 'utf8');
        for (const pattern of secretPatterns) if (pattern.test(text)) errors.push(`posible secreto en ${p}: ${pattern.source}`);
      }
    }
  };
  walk(root);
  return { ok: errors.length === 0, errors };
}
