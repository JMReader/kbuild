import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, flag, has } from '../lib/args.js';
import { loadManifest, archetypeFor, uiCatalogExists } from '../lib/project.js';
import { resolveSkills, subagentsFor } from '../lib/skills.js';
import { loadYaml } from '../lib/yaml.js';
import { pkgPath, resolveDir } from '../lib/paths.js';
import type { GateResult, Stage } from '../types.js';

const stages: Stage[] = ['init', 'plan', 'build', 'review', 'deploy', 'close'];
const soulSections = ['## Qué es', '## Qué problema resuelve', '## Cómo funciona', '## Para quién', '## Gesto propio', '## Qué NO es'];
export function evaluateStage(dir: string, stage: Stage): GateResult {
  const manifest = loadManifest(dir);
  const a = archetypeFor(manifest);
  const blocking: string[] = [];
  const warnings: string[] = [];
  const soulFile = path.join(dir, manifest.artifacts.soul);
  if (!fs.existsSync(soulFile)) blocking.push(`falta ${manifest.artifacts.soul}`);
  else {
    const soul = fs.readFileSync(soulFile, 'utf8');
    for (const section of soulSections) if (!soul.includes(section)) blocking.push(`SOUL.md incompleto: falta ${section}`);
    if (/\{\{[^{}]+\}\}/.test(soul)) blocking.push('SOUL.md tiene placeholders sin resolver');
  }
  if (a.has_ui && ['plan', 'build', 'review', 'deploy'].includes(stage)) {
    if (!manifest.artifacts.design || !fs.existsSync(path.join(dir, manifest.artifacts.design))) blocking.push('falta DESIGN.md obligatorio');
    if (!uiCatalogExists(dir)) blocking.push('falta catálogo vivo /ui');
  }
  if (a.requires_creative_sketch && ['build', 'review', 'deploy'].includes(stage)) {
    const rel = manifest.artifacts.creative_sketch ?? 'docs/SKETCH.md';
    const file = path.join(dir, rel);
    if (!fs.existsSync(file)) blocking.push(`falta gate creativo ${rel}`);
    else if (!/^status:\s*approved\s*$/m.test(fs.readFileSync(file, 'utf8'))) blocking.push(`${rel} no está approved`);
  }
  let perfBudget: Record<string, unknown> | undefined;
  if (manifest.project.public_facing) {
    const budgets = loadYaml<any>(pkgPath('domains', 'code', 'perf-budgets.yaml')).budgets;
    perfBudget = budgets[manifest.project.archetype] ?? budgets[manifest.stack.framework];
  }
  const next = blocking.length ? `Resolver gates: ${blocking[0]}` : stage === 'build' ? 'Implementar el cambio mínimo completo y verificar' : `Avanzar con la fase ${stage}`;
  return { stage, ok: blocking.length === 0, blocking, warnings, skills: resolveSkills(manifest, stage), subagents: subagentsFor(stage), perfBudget, nextAction: next };
}
export async function runStage(argv: string[]): Promise<void> {
  const { positional, flags } = parseArgs(argv);
  const stage = positional[0] as Stage;
  if (!stages.includes(stage)) throw new Error(`Stage inválida: ${stage}. Usá ${stages.join('|')}`);
  const result = evaluateStage(resolveDir(flag(flags, 'dir', '.')), stage);
  if (has(flags, 'json')) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`stage ${stage}: ${result.ok ? 'OK' : 'BLOQUEADO'}`);
    for (const b of result.blocking) console.log(`  ✗ ${b}`);
    console.log(`skills: ${result.skills.join(', ') || 'ninguna'}`);
    console.log(`subagentes: ${result.subagents.join(', ')}`);
    if (result.perfBudget) console.log(`perf budget: ${JSON.stringify(result.perfBudget)}`);
    console.log(`siguiente: ${result.nextAction}`);
  }
  if ((has(flags, 'strict') || !has(flags, 'json')) && !result.ok) process.exitCode = 1;
}
