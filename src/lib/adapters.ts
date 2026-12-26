import fs from 'node:fs';
import path from 'node:path';
import { pkgPath } from './paths.js';
import type { KbuildManifest } from '../types.js';

function copyDir(src: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name), d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
export function syncAdapters(dir: string, manifest: KbuildManifest): string[] {
  const written: string[] = [];
  const targets = manifest.agents.targets;
  const custom = manifest.skills.custom ?? [];
  const activeSkills = [
    ...manifest.skills.core.map((id) => `${id} (core)`),
    ...manifest.skills.domain.map((id) => `${id} (domain)`),
    ...manifest.skills.ui_detected.map((id) => `${id} (ui_detected)`),
    ...custom.map((c) => `${c.id} (custom: ${c.stages.join('/')})`)
  ];
  const agentsBlock = `# AGENTS.md — ${manifest.project.name}

## Cerebro del proyecto

brain: ${manifest.brain.id}
project: ${manifest.brain.project ?? manifest.project.slug}

Este proyecto usa kbuild. Fuente de verdad: \`kbuild.yaml\`, \`SOUL.md\` y contratos en \`docs/\`. El cerebro se resuelve por \`brain.id\` mediante el registro local de la persona; nunca escribas rutas absolutas en este archivo ni en \`kbuild.yaml\`. Antes de construir ejecutá \`kbuild stage <etapa> --strict\` y al cerrar aplicá la política Brain v2.

## Orientación del proyecto

- domain: ${manifest.project.domain}
- archetype: ${manifest.project.archetype}
- public_facing: ${manifest.project.public_facing}
- runtime/framework: ${manifest.stack.runtime}/${manifest.stack.framework}
- skills activas: ${activeSkills.join(', ') || 'ninguna'}
- ciclo y subagentes: init/plan → kbuild-planner + kbuild-creative; build → kbuild-builder-fe/be; review → kbuild-reviewer + kbuild-qa; deploy/close → kbuild-closer.

## Reglas operativas

- Respetá gates de \`SOUL.md\`, \`DESIGN.md\`, \`docs/SKETCH.md\` y catálogo \`/ui\` cuando apliquen.
- Usá las skills copiadas en los adaptadores del proyecto y los subagentes genéricos de \`catalog/agents\`.
- Cero secretos en repo o cerebro.
`;
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), agentsBlock); written.push('AGENTS.md');
  if (targets.includes('claude')) {
    fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `# CLAUDE.md\n\nSeguí \`AGENTS.md\` y el contrato kbuild. Fuente de verdad: \`kbuild.yaml\` y \`SOUL.md\`.\n`); written.push('CLAUDE.md');
  }
  const targetDirs: Record<string, string> = { devin: '.devin', claude: '.claude', codex: '.agents', orca: '.agents' };
  for (const target of new Set(targets)) {
    const base = targetDirs[target] ?? `.${target}`;
    const skillDest = path.join(dir, base, 'skills');
    const agentDest = path.join(dir, base, 'agents');
    copyDir(pkgPath('skills'), skillDest);
    fs.mkdirSync(agentDest, { recursive: true });
    for (const f of fs.readdirSync(pkgPath('catalog', 'agents'))) fs.copyFileSync(pkgPath('catalog', 'agents', f), path.join(agentDest, f));
    written.push(base);
  }
  return [...new Set(written)];
}
