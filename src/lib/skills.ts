import { loadYaml } from './yaml.js';
import { pkgPath } from './paths.js';
import type { KbuildManifest, SkillsLock, Stage } from '../types.js';

export function loadSkillsLock(): SkillsLock { return loadYaml<SkillsLock>(pkgPath('catalog', 'skills.lock.yaml')); }
export function resolveSkills(manifest: KbuildManifest, stage: Stage): string[] {
  const lock = loadSkillsLock();
  const active = new Set<string>(manifest.skills.core);
  for (const id of manifest.skills.domain) active.add(id);
  for (const id of manifest.skills.ui_detected) active.add(id);
  for (const custom of manifest.skills.custom ?? []) active.add(custom.id);
  for (const [id, spec] of Object.entries(lock.skills)) {
    if (spec.match_archetypes?.includes(manifest.project.archetype)) active.add(id);
    if (spec.match_runtimes?.includes(manifest.stack.runtime)) active.add(id);
    if (spec.match_infra && Object.entries(spec.match_infra).every(([k, v]) => (manifest.stack.infra as any)[k] === v)) active.add(id);
  }
  return [...active].filter((id) => lock.skills[id]?.stages.includes(stage) || manifest.skills.custom?.some((c) => c.id === id && c.stages.includes(stage)));
}
export function subagentsFor(stage: Stage): string[] {
  const map: Record<Stage, string[]> = {
    init: ['kbuild-planner'], plan: ['kbuild-planner', 'kbuild-creative'],
    build: ['kbuild-builder-fe', 'kbuild-builder-be'], review: ['kbuild-reviewer', 'kbuild-qa'],
    deploy: ['kbuild-closer', 'kbuild-qa'], close: ['kbuild-closer']
  };
  return map[stage];
}
