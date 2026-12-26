import fs from 'node:fs';
import path from 'node:path';
import { loadYaml } from './yaml.js';
import { pkgPath } from './paths.js';
import type { Detection, Runtime, SkillsLock } from '../types.js';

function readJson(file: string): any { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }
function packageNames(dir: string): Set<string> {
  const pkg = readJson(path.join(dir, 'package.json'));
  return new Set(Object.keys({ ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) }));
}

export function detectProject(dir: string, lockFile = pkgPath('catalog', 'skills.lock.yaml')): Detection {
  const names = packageNames(dir);
  const hasFile = (f: string) => fs.existsSync(path.join(dir, f));
  let runtime: Runtime | null = null;
  if (hasFile('Cargo.toml')) runtime = 'rust';
  else if (hasFile('go.mod')) runtime = 'go';
  else if (hasFile('pyproject.toml') || hasFile('requirements.txt')) runtime = 'python';
  else if (hasFile('package.json')) runtime = 'node-ts';

  let framework: string | null = null;
  if (names.has('next')) framework = 'nextjs-app';
  else if (names.has('astro')) framework = 'astro';
  else if (names.has('vite')) framework = 'vite';
  else if (runtime === 'rust' && hasFile('Cargo.toml')) framework = fs.readFileSync(path.join(dir, 'Cargo.toml'), 'utf8').includes('axum') ? 'axum' : 'cli';
  else if (runtime === 'go') framework = 'net-http';
  else if (runtime === 'python') framework = 'fastapi';
  else if (runtime === 'node-ts') framework = 'cli';

  const uiLibs = new Set<string>();
  const visual = new Set<string>();
  if (names.has('tailwindcss')) uiLibs.add('tailwindcss');
  if (names.has('@radix-ui/react-slot') || names.has('class-variance-authority') || hasFile('components.json')) uiLibs.add('shadcn');
  if (names.has('react') || names.has('react-dom')) uiLibs.add('react');
  if (names.has('next')) uiLibs.add('next');
  if (names.has('astro')) uiLibs.add('astro');
  for (const p of ['vgpu', '@vgpu/core', '@vgpu/three', '@vgpu/react']) if (names.has(p)) visual.add('vgpu');
  if (names.has('gsap') || names.has('@gsap/react')) visual.add('gsap');
  if (names.has('framer-motion') || names.has('motion')) visual.add('motion');
  if (names.has('three')) visual.add('three');

  const infra: Detection['infra'] = {};
  if (names.has('@supabase/supabase-js') || names.has('supabase')) infra.database = 'supabase';
  if (hasFile('vercel.json')) infra.hosting = 'vercel';
  if (names.has('react-ga4') || names.has('@next/third-parties')) infra.analytics = 'ga4';

  const lock = loadYaml<SkillsLock>(lockFile);
  const detectedSkills: string[] = [];
  for (const [id, spec] of Object.entries(lock.skills)) {
    if (spec.category !== 'ui-lib' && spec.category !== 'runtime') continue;
    const pkgHit = spec.detect_packages?.some((p) => names.has(p)) ?? false;
    const fileHit = spec.detect_files?.some((f) => hasFile(f)) ?? false;
    if (pkgHit || fileHit) detectedSkills.push(id);
  }
  return { runtime, framework, uiLibs: [...uiLibs], visualCraft: [...visual], infra, detectedSkills };
}
