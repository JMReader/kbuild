import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { parseArgs, flag, has } from '../lib/args.js';
import { loadManifest, archetypeFor, uiCatalogExists } from '../lib/project.js';
import { resolveDir } from '../lib/paths.js';

const soulSections = ['## Qué es', '## Qué problema resuelve', '## Cómo funciona', '## Para quién', '## Gesto propio', '## Qué NO es'];
const secretPatterns = [/ghp_[A-Za-z0-9_]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/, /sk-[A-Za-z0-9_-]{20,}/, /xoxb-[A-Za-z0-9-]{10,}/, /AIza[0-9A-Za-z_-]{20,}/, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
function frontmatterOk(file: string): boolean {
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return false;
  try { const data = YAML.parse(m[1]); return Boolean(data?.name && data?.description); } catch { return false; }
}
function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', '.brain', '.next', 'out', '.vercel', 'coverage'].includes(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(p, out);
    else if (/\.(md|yaml|yml|json)$/.test(ent.name)) out.push(p);
  }
  return out;
}
export function checkProject(dir: string): { ok: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = []; const warnings: string[] = [];
  try {
    const manifest = loadManifest(dir);
    if (manifest.schema_version !== 1) errors.push('kbuild.yaml schema_version debe ser 1');
    const a = archetypeFor(manifest);
    for (const rel of ['kbuild.yaml', 'AGENTS.md']) {
      const file = path.join(dir, rel);
      if (!fs.existsSync(file)) { errors.push(`falta ${rel}`); continue; }
      const text = fs.readFileSync(file, 'utf8');
      if (/(\/Users\/[A-Za-z0-9._-]+|[A-Z]:\\Users\\)/.test(text)) errors.push(`${rel} contiene rutas absolutas de usuario`);
    }
    const soulFile = path.join(dir, manifest.artifacts.soul);
    if (!fs.existsSync(soulFile)) errors.push('falta SOUL.md');
    else {
      const soul = fs.readFileSync(soulFile, 'utf8');
      for (const section of soulSections) if (!soul.includes(section)) errors.push(`SOUL.md incompleto: falta ${section}`);
      if (/\{\{[^{}]+\}\}/.test(soul)) errors.push('SOUL.md tiene placeholders sin resolver');
    }
    if (a.has_ui) {
      if (!manifest.artifacts.design || !fs.existsSync(path.join(dir, manifest.artifacts.design))) errors.push('falta DESIGN.md');
      if (!uiCatalogExists(dir)) errors.push('falta scaffold /ui');
    }
    if (a.requires_creative_sketch) {
      const rel = manifest.artifacts.creative_sketch ?? 'docs/SKETCH.md';
      if (!fs.existsSync(path.join(dir, rel))) errors.push(`falta ${rel}`);
    }
    const adapterBases = new Set<string>();
    for (const target of manifest.agents.targets) {
      if (target === 'devin') adapterBases.add('.devin');
      if (target === 'claude') adapterBases.add('.claude');
      if (target === 'codex' || target === 'orca') adapterBases.add('.agents');
    }
    if (manifest.agents.targets.includes('claude') && !fs.existsSync(path.join(dir, 'CLAUDE.md'))) errors.push('falta adaptador CLAUDE.md');
    for (const base of adapterBases) {
      for (const rel of [`${base}/skills`, `${base}/agents`]) if (!fs.existsSync(path.join(dir, rel))) errors.push(`falta adaptador ${rel}`);
    }
    for (const base of [...adapterBases].map((b) => `${b}/skills`)) {
      const root = path.join(dir, base);
      if (!fs.existsSync(root)) continue;
      for (const ent of fs.readdirSync(root)) {
        const file = path.join(root, ent, 'SKILL.md');
        if (fs.existsSync(file) && !frontmatterOk(file)) errors.push(`frontmatter inválido en ${path.relative(dir, file)}`);
      }
    }
    for (const base of [...adapterBases].map((b) => `${b}/agents`)) {
      const root = path.join(dir, base);
      if (!fs.existsSync(root)) continue;
      for (const ent of fs.readdirSync(root)) {
        const file = path.join(root, ent);
        if (ent.endsWith('.md') && !frontmatterOk(file)) errors.push(`frontmatter inválido en ${path.relative(dir, file)}`);
      }
    }
    for (const file of walkFiles(dir)) {
      const text = fs.readFileSync(file, 'utf8');
      for (const pattern of secretPatterns) if (pattern.test(text)) errors.push(`posible secreto en ${path.relative(dir, file)}`);
    }
  } catch (error: any) { errors.push(error.message); }
  return { ok: errors.length === 0, errors, warnings };
}
export async function runDoctor(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  const result = checkProject(resolveDir(flag(flags, 'dir', '.')));
  if (has(flags, 'json')) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(result.ok ? 'doctor: OK' : 'doctor: ERROR');
    for (const e of result.errors) console.log(`  ✗ ${e}`);
    for (const w of result.warnings) console.log(`  ! ${w}`);
  }
  if (!result.ok) process.exitCode = 1;
}
