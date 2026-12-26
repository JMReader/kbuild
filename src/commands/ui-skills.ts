import path from 'node:path';
import { parseArgs, flag, has } from '../lib/args.js';
import { detectProject } from '../lib/detector.js';
import { loadManifest } from '../lib/project.js';
import { saveYaml } from '../lib/yaml.js';
import { syncAdapters } from '../lib/adapters.js';
import { resolveDir } from '../lib/paths.js';
import { loadSkillsLock } from '../lib/skills.js';

export async function runUiSkills(argv: string[]): Promise<void> {
  const { positional, flags } = parseArgs(argv);
  if (positional[0] !== 'sync') throw new Error('Uso: kbuild ui-skills sync [--dir <path>] [--check] [--json]');
  const dir = resolveDir(flag(flags, 'dir', '.'));
  const manifest = loadManifest(dir);
  const lock = loadSkillsLock();
  const detected = detectProject(dir).detectedSkills.filter((id) => lock.skills[id]?.category === 'ui-lib' && !manifest.skills.core.includes(id));
  const changed = JSON.stringify(detected.sort()) !== JSON.stringify([...manifest.skills.ui_detected].sort());
  const result = { changed, ui_detected: detected, previous: manifest.skills.ui_detected };
  if (has(flags, 'check')) {
    console.log(has(flags, 'json') ? JSON.stringify(result, null, 2) : changed ? `drift: ${detected.join(', ')}` : 'ui skills sincronizadas');
    if (changed) process.exitCode = 1;
    return;
  }
  manifest.skills.ui_detected = detected;
  saveYaml(path.join(dir, 'kbuild.yaml'), manifest);
  syncAdapters(dir, manifest);
  console.log(has(flags, 'json') ? JSON.stringify(result, null, 2) : `ui_detected actualizado: ${detected.join(', ') || 'ninguna'}`);
}
