import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { packageRoot } from '../lib/paths.js';

const cli = path.join(packageRoot, 'dist', 'cli.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kbuild-cli-test-'));
function run(args: string[], cwd: string) {
  return spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
}
function initProject(archetype: string, extra: any = {}) {
  const dir = tmp();
  const config = { project: { name: 'Prueba', slug: 'prueba', archetype }, brain: { id: 'local', path: './.brain' }, ...extra };
  const file = path.join(dir, 'config.json'); fs.writeFileSync(file, JSON.stringify(config));
  const r = run(['init', dir, '--config', file, '--yes'], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  return dir;
}

test('init --config genera landing con gates y artifacts', () => {
  const dir = initProject('landing');
  for (const rel of ['kbuild.yaml', 'SOUL.md', 'DESIGN.md', 'docs/SKETCH.md', 'src/pages/ui.astro', 'AGENTS.md']) assert.ok(fs.existsSync(path.join(dir, rel)), rel);
  assert.match(run(['stage', 'build', '--dir', dir, '--strict'], dir).stdout, /BLOQUEADO/);
});

test('stage build --strict bloquea draft y habilita approved en landing', () => {
  const dir = initProject('landing');
  let r = run(['stage', 'build', '--dir', dir, '--strict'], dir);
  assert.equal(r.status, 1);
  const sketch = path.join(dir, 'docs/SKETCH.md');
  fs.writeFileSync(sketch, fs.readFileSync(sketch, 'utf8').replace('status: draft', 'status: approved'));
  r = run(['stage', 'build', '--dir', dir, '--strict'], dir);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('init backend-service en Rust, Go y Python no crea UI', () => {
  for (const runtime of ['rust', 'go', 'python'] as const) {
    const dir = initProject('backend-service', { stack: { runtime } });
    assert.ok(fs.existsSync(path.join(dir, 'SOUL.md')));
    assert.ok(!fs.existsSync(path.join(dir, 'DESIGN.md')));
    assert.equal(run(['stage', 'build', '--dir', dir, '--strict'], dir).status, 0);
  }
});

test('import no pisa SOUL existente y sincroniza adapters', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { next: '15', react: '19', tailwindcss: '4' } }));
  fs.writeFileSync(path.join(dir, 'SOUL.md'), '# SOUL custom\n\ncontenido propio\n');
  const r = run(['import', dir, '--yes'], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(fs.readFileSync(path.join(dir, 'SOUL.md'), 'utf8'), '# SOUL custom\n\ncontenido propio\n');
  assert.ok(fs.existsSync(path.join(dir, 'AGENTS.md')));
});

test('ui-skills sync actualiza ui_detected y doctor valida proyecto', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { next: '15', react: '19', tailwindcss: '4', vgpu: '1' } }));
  assert.equal(run(['import', dir, '--yes'], dir).status, 0);
  const r = run(['ui-skills', 'sync', '--dir', dir], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const yaml = fs.readFileSync(path.join(dir, 'kbuild.yaml'), 'utf8');
  assert.match(yaml, /vgpu/);
  const d = run(['doctor', '--dir', dir], dir);
  assert.equal(d.status, 0, d.stdout + d.stderr);
});

test('eval corre en directorios aislados', () => {
  const r = run(['eval'], packageRoot);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /E09_dogfood_self_check/);
});


test('init usa un brain registrado existente sin crear ./.brain', () => {
  const dir = tmp();
  const brainRoot = tmp();
  const registry = path.join(tmp(), 'brains.yaml');
  fs.writeFileSync(registry, `brains:\n  - id: shared\n    path: ${brainRoot}\n`);
  const config = { project: { name: 'Registrado', slug: 'registrado', archetype: 'backend-service' }, brain: { id: 'shared', project: 'registrado' } };
  const file = path.join(dir, 'config.json'); fs.writeFileSync(file, JSON.stringify(config));
  const r = run(['init', dir, '--config', file, '--yes', '--registry', registry], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(!fs.existsSync(path.join(dir, '.brain')));
  assert.ok(fs.existsSync(path.join(brainRoot, 'projects', 'registrado', 'RUMBO.md')));
  assert.ok(!fs.readFileSync(path.join(dir, 'kbuild.yaml'), 'utf8').includes('path:'));
});

test('init crea brain random registrado sin ruta absoluta en kbuild.yaml', () => {
  const dir = tmp();
  const brainRoot = path.join(tmp(), 'vault-random');
  const registry = path.join(tmp(), 'brains.yaml');
  const config = { project: { name: 'Random', slug: 'random', archetype: 'cli-tool' }, brain: { id: 'random-vault', project: 'random', path: brainRoot } };
  const file = path.join(dir, 'config.json'); fs.writeFileSync(file, JSON.stringify(config));
  const r = run(['init', dir, '--config', file, '--yes', '--registry', registry], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(path.join(brainRoot, 'RUMBO.md')));
  assert.ok(fs.readFileSync(registry, 'utf8').includes(brainRoot));
  const manifest = fs.readFileSync(path.join(dir, 'kbuild.yaml'), 'utf8');
  assert.ok(!manifest.includes(brainRoot));
  assert.ok(!manifest.includes('path:'));
});

test('brain session high actualiza INDEX y TLDR sin acumular bloques', () => {
  const dir = initProject('cli-tool');
  for (const topic of ['Hito uno', 'Hito dos']) {
    const r = run(['brain', 'session', '--dir', dir, '--impact', 'high', '--topic', topic, '--body', `Trabajo de ${topic}`, '--next-step', 'Seguir'], dir);
    assert.equal(r.status, 0, r.stderr + r.stdout);
  }
  const index = fs.readFileSync(path.join(dir, '.brain', 'INDEX.md'), 'utf8');
  const tldr = fs.readFileSync(path.join(dir, '.brain', 'TLDR.md'), 'utf8');
  assert.match(index, /Hito dos/);
  assert.match(tldr, /Hito dos/);
  assert.equal((index.match(/<!-- kbuild:last-session -->/g) ?? []).length, 1);
  assert.equal((tldr.match(/<!-- kbuild:last-session -->/g) ?? []).length, 1);
});

test('brain promote migra a vault dedicado y actualiza kbuild.yaml/AGENTS', () => {
  const dir = initProject('cli-tool');
  const target = path.join(tmp(), 'vault-promovido');
  const registry = path.join(tmp(), 'brains.yaml');
  const r = run(['brain', 'promote', '--dir', dir, '--to', target, '--id', 'vault-promovido', '--registry', registry], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  for (const rel of ['RUMBO.md', 'TLDR.md', 'INDEX.md', 'sessions', 'wiki/INDEX.md', 'references/INDEX.md']) assert.ok(fs.existsSync(path.join(target, rel)), rel);
  const manifest = fs.readFileSync(path.join(dir, 'kbuild.yaml'), 'utf8');
  assert.match(manifest, /id: "?vault-promovido"?/);
  assert.ok(!manifest.includes('./.brain'));
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /brain: vault-promovido/);
  assert.ok(fs.readFileSync(registry, 'utf8').includes(target));
});

test('doctor respeta subset agents.targets solo devin', () => {
  const dir = initProject('cli-tool', { agents: { targets: ['devin'] } });
  assert.ok(fs.existsSync(path.join(dir, '.devin', 'skills')));
  const r = run(['doctor', '--dir', dir], dir);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
