import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { parseArgs, flag, has } from '../lib/args.js';
import { loadManifest } from '../lib/project.js';
import { detectProject } from '../lib/detector.js';
import { loadSkillsLock, resolveSkills } from '../lib/skills.js';
import { saveYaml } from '../lib/yaml.js';
import { resolveDir } from '../lib/paths.js';
import { syncAdapters } from '../lib/adapters.js';
import type { KbuildManifest, Stage } from '../types.js';

const allStages: Stage[] = ['init', 'plan', 'build', 'review', 'deploy', 'close'];
const homeScanDirs = () => [path.join(os.homedir(), '.agents', 'skills'), path.join(os.homedir(), '.claude', 'skills'), path.join(os.homedir(), '.codex', 'skills'), path.join(os.homedir(), '.config', 'devin', 'skills')];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-skill';
function custom(manifest: KbuildManifest) { manifest.skills.custom ??= []; return manifest.skills.custom; }
function readSkillMeta(file: string): { id: string; description: string } | null {
  try {
    const text = fs.readFileSync(file, 'utf8');
    const m = text.match(/^---\n([\s\S]*?)\n---/);
    if (!m) return null;
    const data = YAML.parse(m[1]);
    if (!data?.name) return null;
    return { id: String(data.name), description: String(data.description ?? '') };
  } catch { return null; }
}
function scanDirs(dirs: string[]) {
  const found: Array<{ id: string; description: string; path: string }> = [];
  for (const root of dirs) {
    if (!root || !fs.existsSync(root)) continue;
    for (const ent of fs.readdirSync(root, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const file = path.join(root, ent.name, 'SKILL.md');
      const meta = fs.existsSync(file) ? readSkillMeta(file) : null;
      if (meta) found.push({ ...meta, path: path.join(root, ent.name) });
    }
  }
  return found;
}
function copySkill(srcDir: string, projectDir: string, id: string, manifest: KbuildManifest) {
  const targets = new Set(manifest.agents.targets.map((t) => t === 'devin' ? '.devin' : t === 'claude' ? '.claude' : '.agents'));
  for (const base of targets) {
    const dest = path.join(projectDir, base, 'skills', id);
    if (path.resolve(srcDir) === path.resolve(dest)) continue;
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
      if (ent.isFile()) fs.copyFileSync(path.join(srcDir, ent.name), path.join(dest, ent.name));
    }
  }
}
function scaffoldSkill(projectDir: string, id: string, description: string): string {
  const dir = path.join(projectDir, '.agents', 'skills', id);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'SKILL.md');
  if (!fs.existsSync(file)) fs.writeFileSync(file, `---\nname: ${id}\ndescription: ${description || `Skill personalizada ${id}`}\n---\n# ${id}\n\nDescribí acá cuándo usarla, pasos concretos, entradas esperadas y criterios de verificación. Mantenela corta y accionable.\n`);
  return dir;
}
function register(manifest: KbuildManifest, id: string, stage: Stage, source: string, how: string) {
  const existing = custom(manifest).find((c) => c.id === id);
  if (existing) { if (!existing.stages.includes(stage)) existing.stages.push(stage); existing.source ??= source; existing.how_to_use ??= how; }
  else custom(manifest).push({ id, stages: [stage], source, how_to_use: how });
}
async function listSkills(dir: string, json: boolean) {
  const manifest = loadManifest(dir);
  const lock = loadSkillsLock();
  const active = new Set([...manifest.skills.core, ...manifest.skills.domain, ...manifest.skills.ui_detected, ...(manifest.skills.custom ?? []).map((c) => c.id)]);
  const report = {
    active: [...active].map((id) => ({ id, stages: manifest.skills.custom?.find((c) => c.id === id)?.stages ?? lock.skills[id]?.stages ?? allStages, source: manifest.skills.custom?.find((c) => c.id === id)?.source ?? lock.skills[id]?.source ?? 'project' })),
    available: Object.entries(lock.skills).map(([id, spec]) => ({ id, category: spec.category, stages: spec.stages, description: spec.description, active: active.has(id) }))
  };
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log('Skills activas:');
    for (const s of report.active) console.log(`  ${s.id} [${s.stages.join(',')}] (${s.source})`);
    console.log('Disponibles en catálogo:');
    for (const s of report.available) console.log(`  ${s.active ? '*' : '-'} ${s.id} [${s.stages.join(',')}] — ${s.description}`);
  }
}
async function addSkill(dir: string, input: string, flags: Record<string, string | boolean>) {
  if (!input) throw new Error('Uso: kbuild skills add <name-or-path> [--stage <stage>] [--description <text>]');
  const manifest = loadManifest(dir);
  const stage = flag(flags, 'stage', 'build') as Stage;
  if (!allStages.includes(stage)) throw new Error(`stage inválida: ${stage}`);
  const description = flag(flags, 'description');
  const how = flag(flags, 'how');
  let sourcePath: string | null = null;
  let id = slug(input);
  const asPath = path.resolve(process.cwd(), input);
  if (fs.existsSync(asPath)) {
    sourcePath = fs.statSync(asPath).isDirectory() ? asPath : path.dirname(asPath);
    const meta = readSkillMeta(path.join(sourcePath, 'SKILL.md'));
    if (!meta) throw new Error(`No hay SKILL.md válido en ${sourcePath}`);
    id = meta.id;
  } else {
    const lock = loadSkillsLock();
    const local = scanDirs(homeScanDirs()).find((s) => s.id === input);
    if (lock.skills[input]) id = input;
    else if (local) { sourcePath = local.path; id = local.id; }
    else sourcePath = scaffoldSkill(dir, id, description);
  }
  if (sourcePath) copySkill(sourcePath, dir, id, manifest);
  register(manifest, id, stage, sourcePath ? 'local' : 'catalog', how || description || `Usar durante ${stage} cuando aplique al objetivo del proyecto.`);
  saveYaml(path.join(dir, 'kbuild.yaml'), manifest);
  syncAdapters(dir, manifest);
  console.log(`skill registrada: ${id} [${stage}]`);
}
async function assess(dir: string, flags: Record<string, string | boolean>) {
  const manifest = loadManifest(dir);
  const scan = flag(flags, 'scan-dirs') ? flag(flags, 'scan-dirs').split(',').map((s) => path.resolve(s)) : homeScanDirs();
  const local = scanDirs(scan);
  const lock = loadSkillsLock();
  const detected = detectProject(dir);
  const activeIds = new Set([...manifest.skills.core, ...manifest.skills.domain, ...manifest.skills.ui_detected, ...(manifest.skills.custom ?? []).map((c) => c.id)]);
  const activeByStage = allStages.map((stage) => ({ stage, skills: resolveSkills(manifest, stage) }));
  const recommended: any[] = [];
  for (const [id, spec] of Object.entries(lock.skills)) {
    if (activeIds.has(id)) continue;
    const reasons: string[] = [];
    if (spec.match_archetypes?.includes(manifest.project.archetype)) reasons.push(`encaja con arquetipo ${manifest.project.archetype}`);
    if (spec.match_runtimes?.includes(manifest.stack.runtime)) reasons.push(`encaja con runtime ${manifest.stack.runtime}`);
    if (spec.match_infra && Object.entries(spec.match_infra).some(([k, v]) => (manifest.stack.infra as any)[k] === v)) reasons.push('encaja con infra declarada');
    if (spec.detect_packages?.some((p) => detected.detectedSkills.includes(id)) || detected.detectedSkills.includes(id)) reasons.push('dependencia real detectada');
    if (spec.category === 'growth' && manifest.project.public_facing) reasons.push('proyecto público');
    if (!reasons.length) continue;
    const stage = spec.stages[0];
    recommended.push({ id, stages: spec.stages, why: reasons.join('; '), command: `kbuild skills add ${id} --stage ${stage}` });
  }
  const localCandidates = [...new Map(local.filter((s) => !activeIds.has(s.id)).map((s) => [s.id, s])).values()].map((s) => ({ id: s.id, description: s.description, path: s.path, suggested_stage: 'review', command: `kbuild skills add ${s.id} --stage review` }));
  const soulNote = fs.existsSync(path.join(dir, 'SOUL.md')) ? 'Revisar contra las metas y gesto propio de SOUL.md antes de aprobar cada skill.' : 'Falta SOUL.md.';
  const report = { activeByStage, recommended, localCandidates, soulNote };
  if (has(flags, 'json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.log('Evaluación inicial de skills');
    console.log('\n1. Activas por etapa:');
    for (const x of activeByStage) console.log(`  ${x.stage}: ${x.skills.join(', ') || 'ninguna'}`);
    console.log('\n2. Recomendadas:');
    for (const r of recommended) console.log(`  ${r.id} [${r.stages.join(',')}] — ${r.why}\n    ${r.command}`);
    console.log('\n3. Instaladas localmente para evaluar con el agente:');
    for (const s of localCandidates) console.log(`  ${s.id} — ${s.description}\n    ${s.command}`);
    console.log(`\n${soulNote}`);
  }
}
export async function runSkills(argv: string[]): Promise<void> {
  const { positional, flags } = parseArgs(argv);
  const dir = resolveDir(flag(flags, 'dir', '.'));
  const sub = positional[0] ?? 'list';
  if (sub === 'list') return listSkills(dir, has(flags, 'json'));
  if (sub === 'add') return addSkill(dir, positional[1], flags);
  if (sub === 'assess') return assess(dir, flags);
  throw new Error('Uso: kbuild skills <list|add|assess>');
}
