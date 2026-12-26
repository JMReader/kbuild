import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, flag, has } from '../lib/args.js';
import { detectProject } from '../lib/detector.js';
import { loadManifest, makeManifest, scaffoldArtifacts, archetypeFor } from '../lib/project.js';
import { saveYaml } from '../lib/yaml.js';
import { syncAdapters } from '../lib/adapters.js';
import { initBrain } from '../lib/brain.js';
import { loadConfig } from './init.js';
import { loadSkillsLock } from '../lib/skills.js';
import { resolveDir } from '../lib/paths.js';
import type { KbuildManifest } from '../types.js';

export async function runImport(argv: string[]): Promise<void> {
  const { positional, flags } = parseArgs(argv);
  const dir = resolveDir(positional[0] ?? flag(flags, 'dir', '.'));
  const force = has(flags, 'force');
  const file = path.join(dir, 'kbuild.yaml');
  const config = await loadConfig(flag(flags, 'config'));
  let manifest: KbuildManifest;
  if (fs.existsSync(file) && !force) manifest = loadManifest(dir);
  else {
    const detected = detectProject(dir);
    let archetype = 'webapp';
    if (!detected.uiLibs.length && detected.runtime && detected.runtime !== 'node-ts') archetype = 'backend-service';
    else if (!detected.uiLibs.length && detected.framework === 'cli') archetype = 'cli-tool';
    else if (detected.framework === 'astro') archetype = 'landing';
    else if (detected.framework === 'vite') archetype = 'tool';
    const lock = loadSkillsLock();
    const uiDetected = detected.detectedSkills.filter((id) => lock.skills[id]?.category === 'ui-lib');
    manifest = makeManifest({ ...config, project: { name: path.basename(dir), slug: path.basename(dir), archetype, ...(config.project ?? {}) }, brain: { id: 'local', path: './.brain', ...(config.brain ?? {}) }, stack: { runtime: detected.runtime ?? 'node-ts', framework: detected.framework ?? 'cli', ui_libs: detected.uiLibs, visual_craft: detected.visualCraft, infra: detected.infra }, skills: { ui_detected: uiDetected } });
    saveYaml(file, manifest);
  }
  scaffoldArtifacts(dir, manifest, force);
  if (!fs.existsSync(path.join(dir, '.brain', '.brain-config.yaml')) && manifest.brain.id === 'local') {
    initBrain({ root: path.join(dir, '.brain'), id: 'local', project: manifest.brain.project ?? manifest.project.slug, projectName: manifest.project.name, noRegister: true });
  }
  const adapted = syncAdapters(dir, manifest);
  console.log(`kbuild import listo. runtime=${manifest.stack.runtime} framework=${manifest.stack.framework}`);
  console.log(`Adaptadores sincronizados: ${adapted.join(', ')}`);
  console.log('No se sobrescribieron kbuild.yaml, SOUL.md ni DESIGN.md existentes salvo --force.');
  console.log('Primer kickoff: corré `kbuild skills assess` con el agente y evaluá qué skills sumar al proyecto/cerebro.');
}
