import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectProject } from '../lib/detector.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kbuild-detector-test-'));

test('detecta Next, shadcn, vgpu, Tailwind, Astro y GSAP sin falsos positivos', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { next: '15', react: '19', tailwindcss: '4', vgpu: '1', gsap: '3', '@radix-ui/react-slot': '1' } }));
  fs.writeFileSync(path.join(dir, 'components.json'), '{}');
  const d = detectProject(dir);
  assert.equal(d.runtime, 'node-ts');
  assert.equal(d.framework, 'nextjs-app');
  for (const x of ['next', 'react', 'tailwindcss', 'shadcn']) assert.ok(d.uiLibs.includes(x), x);
  for (const x of ['vgpu', 'gsap']) assert.ok(d.visualCraft.includes(x), x);
  assert.ok(!d.uiLibs.includes('astro'));

  const astro = tmp();
  fs.writeFileSync(path.join(astro, 'package.json'), JSON.stringify({ dependencies: { astro: '5' } }));
  assert.equal(detectProject(astro).framework, 'astro');
  assert.ok(detectProject(astro).uiLibs.includes('astro'));
});

test('detecta runtimes Python, Go, Rust y Node-TS por manifiestos reales', () => {
  for (const [runtime, file] of [['python', 'pyproject.toml'], ['python', 'requirements.txt'], ['go', 'go.mod'], ['rust', 'Cargo.toml']] as const) {
    const dir = tmp(); fs.writeFileSync(path.join(dir, file), '');
    assert.equal(detectProject(dir).runtime, runtime);
  }
  const node = tmp(); fs.writeFileSync(path.join(node, 'package.json'), '{}');
  assert.equal(detectProject(node).runtime, 'node-ts');
  const empty = tmp();
  assert.equal(detectProject(empty).runtime, null);
  assert.deepEqual(detectProject(empty).uiLibs, []);
});
