import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { packageRoot } from '../lib/paths.js';

const cli = path.join(packageRoot, 'dist', 'cli.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kbuild-skills-test-'));
const run = (args: string[], cwd: string) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
function project() {
  const dir = tmp();
  const config = path.join(dir, 'config.json');
  fs.writeFileSync(config, JSON.stringify({ project: { name: 'Skills', slug: 'skills', archetype: 'webapp' }, brain: { id: 'local', path: './.brain' } }));
  const r = run(['init', dir, '--config', config, '--yes'], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  return dir;
}

test('skills list muestra activas y catálogo', () => {
  const dir = project();
  const r = run(['skills', 'list', '--dir', dir], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /kbuild/);
  assert.match(r.stdout, /Disponibles en catálogo/);
});

test('skills add copia SKILL.md local, registra catálogo y scaffold custom', () => {
  const dir = project();
  const src = tmp(); fs.mkdirSync(path.join(src, 'local-skill'));
  fs.writeFileSync(path.join(src, 'local-skill', 'SKILL.md'), '---\nname: local-skill\ndescription: skill local de prueba\n---\n# local\n');
  let r = run(['skills', 'add', path.join(src, 'local-skill'), '--stage', 'review', '--dir', dir], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(path.join(dir, '.claude', 'skills', 'local-skill', 'SKILL.md')));
  let yaml = fs.readFileSync(path.join(dir, 'kbuild.yaml'), 'utf8');
  assert.match(yaml, /local-skill/);

  r = run(['skills', 'add', 'seo-audit', '--stage', 'review', '--dir', dir], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  yaml = fs.readFileSync(path.join(dir, 'kbuild.yaml'), 'utf8');
  assert.match(yaml, /seo-audit/);

  r = run(['skills', 'add', 'mi-skill-nueva', '--stage', 'plan', '--description', 'Reglas propias', '--how', 'Usarla al planificar decisiones propias', '--dir', dir], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(path.join(dir, '.agents', 'skills', 'mi-skill-nueva', 'SKILL.md')));
  assert.match(fs.readFileSync(path.join(dir, 'kbuild.yaml'), 'utf8'), /Usarla al planificar decisiones propias/);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /mi-skill-nueva/);
});

test('skills assess usa scan-dirs temporales sin depender del home', () => {
  const dir = project();
  const scan = tmp(); fs.mkdirSync(path.join(scan, 'skill-x'));
  fs.writeFileSync(path.join(scan, 'skill-x', 'SKILL.md'), '---\nname: skill-x\ndescription: ayuda de prueba\n---\n');
  const r = run(['skills', 'assess', '--dir', dir, '--scan-dirs', scan], dir);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /skill-x/);
  assert.match(r.stdout, /kbuild skills add/);
});
