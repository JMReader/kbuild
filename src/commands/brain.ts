import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, flag, has } from '../lib/args.js';
import { initBrain, resolveBrain, writeSession, promoteToWiki, lintBrain, classifyImpact, wikiNeedsPromotion } from '../lib/brain.js';
import { loadManifest } from '../lib/project.js';
import { saveYaml } from '../lib/yaml.js';
import { registerBrain, defaultRegistryPath } from '../lib/registry.js';
import { syncAdapters } from '../lib/adapters.js';
import { resolveDir } from '../lib/paths.js';

function out(value: any, json: boolean) { console.log(json ? JSON.stringify(value, null, 2) : typeof value === 'string' ? value : JSON.stringify(value, null, 2)); }
function copyDir(src: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name), d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else if (!fs.existsSync(d)) fs.copyFileSync(s, d);
  }
}
export async function runBrain(argv: string[]): Promise<void> {
  const { positional, flags } = parseArgs(argv);
  const sub = positional[0];
  const dir = resolveDir(flag(flags, 'dir', '.'));
  const json = has(flags, 'json');
  const registry = flag(flags, 'registry') || undefined;
  if (sub === 'init') {
    const root = flag(flags, 'path') || path.join(dir, '.brain');
    const result = initBrain({ root, id: flag(flags, 'id', 'local'), project: flag(flags, 'project', path.basename(dir)), layout: flag(flags, 'layout', 'single'), registryFile: registry, noRegister: has(flags, 'no-register') || !registry });
    out({ ok: true, root: result.root, projectRoot: result.projectRoot }, json);
    return;
  }
  const manifest = loadManifest(dir);
  const resolved = resolveBrain(manifest, dir, registry);
  if (sub === 'resolve') { out({ id: manifest.brain.id, root: resolved.root, projectRoot: resolved.projectRoot, layout: resolved.layout }, json); return; }
  if (sub === 'status') { out({ id: manifest.brain.id, exists: fs.existsSync(resolved.projectRoot), lint: lintBrain(resolved.projectRoot) }, json); return; }
  if (sub === 'session' || sub === 'close') {
    const impact = flag(flags, 'impact') || classifyImpact(flag(flags, 'topic', ''));
    const result = writeSession({ projectRoot: resolved.projectRoot, brainId: manifest.brain.id, project: manifest.brain.project ?? manifest.project.slug, topic: flag(flags, 'topic', 'sesion'), impact, agent: flag(flags, 'agent', 'agent'), body: flag(flags, 'body'), withSession: has(flags, 'with-session'), nextStep: flag(flags, 'next-step') || undefined });
    const promote = has(flags, 'wiki-repeat') || wikiNeedsPromotion(resolved.projectRoot, flag(flags, 'topic', 'sesion'));
    const wiki = promote && result.impact !== 'zero' ? promoteToWiki({ projectRoot: resolved.projectRoot, topic: flag(flags, 'topic', 'sesion') }) : null;
    out({ ...result, wiki }, json);
    return;
  }
  if (sub === 'lint') {
    const result = lintBrain(resolved.projectRoot);
    out(result, json);
    if (!result.ok) process.exitCode = 1;
    return;
  }
  if (sub === 'wiki-promote') {
    const topic = flag(flags, 'topic');
    if (!topic) throw new Error('kbuild brain wiki-promote requiere --topic');
    out({ file: promoteToWiki({ projectRoot: resolved.projectRoot, topic }) }, json);
    return;
  }
  if (sub === 'promote') {
    const to = flag(flags, 'to');
    const newId = flag(flags, 'id');
    if (!to || !newId) throw new Error('Uso: kbuild brain promote --to <new-dir> --id <new-id> [--registry <file>] [--no-register]');
    const target = path.resolve(process.cwd(), to);
    copyDir(resolved.projectRoot, target);
    fs.writeFileSync(path.join(target, '.brain-config.yaml'), `schema_version: 2\nbrain:\n  id: "${newId}"\nlayout: "single"\ndocs:\n  rumbo: "RUMBO.md"\n  tldr: "TLDR.md"\n  index: "INDEX.md"\n  sessions: "sessions"\n  wiki: "wiki"\n  references: "references"\n`);
    if (!has(flags, 'no-register')) registerBrain({ id: newId, path: target, layout: 'single' }, registry ?? defaultRegistryPath());
    manifest.brain.id = newId;
    delete manifest.brain.path;
    saveYaml(path.join(dir, 'kbuild.yaml'), manifest);
    syncAdapters(dir, manifest);
    out({ ok: true, id: newId, path: target, projectRoot: target }, json);
    return;
  }
  throw new Error('Uso: kbuild brain <init|resolve|status|session|lint|promote|wiki-promote>');
}
