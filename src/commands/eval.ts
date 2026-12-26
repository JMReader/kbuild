import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { parseArgs, has } from '../lib/args.js';
import { makeManifest, scaffoldArtifacts } from '../lib/project.js';
import { saveYaml, loadYaml } from '../lib/yaml.js';
import { initBrain, lintBrain, writeSession, classifyImpact, wikiNeedsPromotion } from '../lib/brain.js';
import { syncAdapters } from '../lib/adapters.js';
import { evaluateStage } from './stage.js';
import { detectProject } from '../lib/detector.js';
import { checkProject } from './doctor.js';
import { packageRoot, pkgPath } from '../lib/paths.js';

function tmp(name: string) { return fs.mkdtempSync(path.join(os.tmpdir(), `kbuild-eval-${name}-`)); }
function fm(file: string) {
  const m = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  try { return YAML.parse(m[1]); } catch { return null; }
}
const evalScanRoots: string[] = [];
function seedProject(dir: string, archetype: string, extra: any = {}) {
  evalScanRoots.push(dir);
  fs.mkdirSync(dir, { recursive: true });
  const manifest = makeManifest({ project: { name: 'Eval', slug: 'eval', archetype }, brain: { id: 'local', path: './.brain' }, ...extra });
  saveYaml(path.join(dir, 'kbuild.yaml'), manifest);
  scaffoldArtifacts(dir, manifest, true);
  initBrain({ root: path.join(dir, '.brain'), id: 'local', project: 'eval', projectName: 'Eval', noRegister: true });
  syncAdapters(dir, manifest);
  return manifest;
}
function check(id: string, fn: () => void) {
  try { fn(); return { id, pass: true, details: 'ok' }; }
  catch (e: any) { return { id, pass: false, details: e.message }; }
}
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }

const scanSecretPatterns = [
  /ghp_[A-Za-z0-9_]{20,}/g, /github_pat_[A-Za-z0-9_]{20,}/g, /sk-[A-Za-z0-9_-]{20,}/g, /xoxb-[A-Za-z0-9-]{10,}/g,
  /AIza[0-9A-Za-z_-]{20,}/g, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, /-----BEGIN [A-Z ]*PRIVATE KEY-----/g
];
function countSecretLeaks(roots: string[]): number {
  let count = 0;
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git'].includes(ent.name)) continue;
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) { walk(p); continue; }
      if (!/\.(md|yaml|yml|json|ts|tsx|html|astro)$/.test(ent.name)) continue;
      const text = fs.readFileSync(p, 'utf8');
      for (const pattern of scanSecretPatterns) count += text.match(pattern)?.length ?? 0;
    }
  };
  for (const root of roots) walk(root);
  return count;
}

export async function runEval(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  evalScanRoots.length = 0;
  const suite = loadYaml<any>(pkgPath('evals', 'suite.yaml'));
  const results = [
    check('E01_manifest_valid', () => {
      const dir = tmp('e01'); seedProject(dir, 'landing');
      const manifest = loadYaml<any>(path.join(dir, 'kbuild.yaml'));
      assert(manifest.schema_version === 1, 'schema_version inválido');
      for (const rel of ['kbuild.yaml', 'AGENTS.md']) assert(!/(\/Users\/|[A-Z]:\\Users\\)/.test(fs.readFileSync(path.join(dir, rel), 'utf8')), `${rel} tiene ruta absoluta`);
    }),
    check('E02_soul_complete', () => {
      const dir = tmp('e02'); seedProject(dir, 'webapp');
      const soul = fs.readFileSync(path.join(dir, 'SOUL.md'), 'utf8');
      for (const section of ['## Qué es', '## Qué problema resuelve', '## Cómo funciona', '## Para quién', '## Gesto propio', '## Qué NO es']) assert(soul.includes(section), `falta ${section}`);
      assert(!/\{\{/.test(soul), 'placeholder sin resolver');
    }),
    check('E03_ui_and_design_contract', () => {
      const dir = tmp('e03'); seedProject(dir, 'webapp');
      assert(fs.existsSync(path.join(dir, 'DESIGN.md')), 'falta DESIGN');
      assert(fs.existsSync(path.join(dir, 'app/ui/page.tsx')), 'falta /ui next');
    }),
    check('E04_landing_sketch_gate', () => {
      const dir = tmp('e04'); seedProject(dir, 'landing');
      assert(!evaluateStage(dir, 'build').ok, 'draft no bloqueó');
      const sketch = path.join(dir, 'docs', 'SKETCH.md');
      fs.writeFileSync(sketch, fs.readFileSync(sketch, 'utf8').replace('status: draft', 'status: approved'));
      assert(evaluateStage(dir, 'build').ok, 'approved no habilitó');
    }),
    check('E05_multi_agent_adapters', () => {
      const dir = tmp('e05'); seedProject(dir, 'webapp');
      for (const rel of ['AGENTS.md', 'CLAUDE.md']) assert(fs.existsSync(path.join(dir, rel)), `falta ${rel}`);
      for (const base of ['.devin', '.claude', '.agents']) {
        assert(fs.existsSync(path.join(dir, base, 'skills', 'kbuild', 'SKILL.md')), `falta skill ${base}`);
        assert(fs.existsSync(path.join(dir, base, 'agents', 'kbuild-planner.md')), `falta agente ${base}`);
        const meta = fm(path.join(dir, base, 'skills', 'kbuild', 'SKILL.md'));
        assert(meta?.name && meta?.description, `frontmatter inválido ${base}`);
      }
    }),
    check('E06_multi_runtime_and_ui_detection', () => {
      const ui = tmp('ui');
      fs.writeFileSync(path.join(ui, 'package.json'), JSON.stringify({ dependencies: { next: 'x', react: 'x', tailwindcss: 'x', vgpu: 'x', gsap: 'x', '@radix-ui/react-slot': 'x' } }));
      fs.writeFileSync(path.join(ui, 'components.json'), '{}');
      const d = detectProject(ui);
      assert(d.runtime === 'node-ts' && d.framework === 'nextjs-app', 'detect next falló');
      for (const x of ['tailwindcss', 'shadcn', 'react', 'next']) assert(d.uiLibs.includes(x), `falta ui ${x}`);
      for (const x of ['vgpu', 'gsap']) assert(d.visualCraft.includes(x), `falta visual ${x}`);
      for (const [runtime, file] of [['python', 'pyproject.toml'], ['go', 'go.mod'], ['rust', 'Cargo.toml']] as const) {
        const r = tmp(runtime); fs.writeFileSync(path.join(r, file), '');
        assert(detectProject(r).runtime === runtime, `runtime ${runtime}`);
      }
      const empty = tmp('empty'); assert(detectProject(empty).runtime === null, 'falso positivo runtime');
    }),
    check('E07_brain_v2_random_folder', () => {
      const root = tmp('brain-random');
      initBrain({ root, id: 'random', project: 'x', noRegister: true });
      for (const rel of ['.brain-config.yaml', 'RUMBO.md', 'TLDR.md', 'INDEX.md', 'sessions', 'wiki/INDEX.md', 'references/INDEX.md']) assert(fs.existsSync(path.join(root, rel)), `falta ${rel}`);
    }),
    check('E08_brain_impact_wiki_and_secrets', () => {
      const root = tmp('brain-impact'); initBrain({ root, id: 'x', project: 'x', noRegister: true });
      assert(classifyImpact('solo dudas, impacto zero') === 'zero', 'zero falló');
      assert(classifyImpact('idea suelta para capture') === 'capture', 'capture falló');
      assert(classifyImpact('deploy de alto impacto') === 'high', 'high falló');
      const zero = writeSession({ projectRoot: root, brainId: 'x', project: 'x', topic: 'ruido', impact: 'zero' });
      assert(!zero.written, 'zero escribió sesión');
      writeSession({ projectRoot: root, brainId: 'x', project: 'x', topic: 'RLS tenants', impact: 'medium', body: 'Primera repetición.' });
      writeSession({ projectRoot: root, brainId: 'x', project: 'x', topic: 'RLS tenants', impact: 'medium', body: 'Segunda repetición.' });
      assert(wikiNeedsPromotion(root, 'RLS tenants'), 'regla 2x no detectada');
      fs.appendFileSync(path.join(root, 'TLDR.md'), '\ntoken de prueba ghp_' + '123456789012345678901234567890' + '\n');
      assert(!lintBrain(root).ok, 'lint no detectó secreto');
    }),
    check('E09_dogfood_self_check', () => {
      const result = checkProject(packageRoot);
      assert(result.ok, `doctor falló: ${result.errors.join('; ')}`);
    })
  ];
  const passRate = results.filter((r) => r.pass).length / results.length;
  let rubric: any = null;
  if (has(flags, 'rubric')) {
    const file = pkgPath('evals', 'scenarios', 'scenarios.yaml');
    const data = loadYaml<any>(file);
    const scenarios = data.scenarios.map((s: any) => ({ id: s.id, criteria: s.criteria.length, weight: s.criteria.reduce((n: number, c: any) => n + c.weight, 0), pass: Math.abs(s.criteria.reduce((n: number, c: any) => n + c.weight, 0) - 1) < 0.001 }));
    rubric = { file, pass_threshold: data.pass_threshold, scenarios, valid: scenarios.every((s: any) => s.pass) };
  }
  const secretLeaks = countSecretLeaks([packageRoot, ...evalScanRoots]);
  const output = { passRate, threshold: suite.thresholds.deterministic_pass_rate, secretLeaks, maxSecretLeaks: suite.thresholds.max_secret_leaks, pass: passRate >= suite.thresholds.deterministic_pass_rate && secretLeaks <= suite.thresholds.max_secret_leaks && (!rubric || rubric.valid), results, rubric };
  console.log(JSON.stringify(output, null, 2));
  if (!output.pass) process.exitCode = 1;
}
