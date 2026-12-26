import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { parseArgs, flag, has } from '../lib/args.js';
import { archetypes, makeManifest, scaffoldArtifacts } from '../lib/project.js';
import { saveYaml } from '../lib/yaml.js';
import { initBrain } from '../lib/brain.js';
import { syncAdapters } from '../lib/adapters.js';
import { defaultRegistryPath, findBrain, readCerebroRegistry, readRegistry, registerBrain } from '../lib/registry.js';
import { resolveDir } from '../lib/paths.js';

export async function loadConfig(value: string): Promise<any> {
  if (!value) return {};
  if (fs.existsSync(value)) return JSON.parse(fs.readFileSync(value, 'utf8'));
  return JSON.parse(value);
}
function setDeep(config: any, key: string, value: any) {
  const parts = key.split('.'); let cur = config;
  while (parts.length > 1) { const p = parts.shift()!; cur[p] ??= {}; cur = cur[p]; }
  cur[parts[0]] = value;
}
const bool = (s: string) => /^(s|si|sí|y|yes|true|1)$/i.test(s.trim());
async function interactive(config: any): Promise<any> {
  const rl = readline.createInterface({ input, output });
  const askRaw = async (question: string, fallback = '') => (await rl.question(`${question}${fallback ? ` [${fallback}]` : ''}: `)).trim() || fallback;
  const ask = async (key: string, question: string, fallback = '') => setDeep(config, key, await askRaw(question, fallback));
  const arches = archetypes();
  console.log('kbuild init — 5 bloques: identidad, alma, cerebro, stack/diseño, agentes/skills');

  await ask('project.name', '1/5 Nombre del proyecto', 'Nuevo proyecto');
  await ask('project.archetype', '1/5 Arquetipo (landing/webapp/tool/backend-service/cli-tool)', 'webapp');
  const arch = arches[config.project.archetype] ?? arches.webapp;
  const pf = await askRaw(`1/5 ¿Es de cara al público? (s/n)`, arch.default_public_facing ? 's' : 'n');
  config.project.public_facing = bool(pf);

  await ask('soul.what_is', '2/5 SOUL — ¿Qué es?', `${config.project.name} es un proyecto gestionado con kbuild.`);
  await ask('soul.problem', '2/5 SOUL — ¿Qué problema concreto resuelve y para quién?', 'Pendiente de definir con precisión.');
  await ask('soul.how_it_works', '2/5 SOUL — ¿Cómo funciona?', '1. Define identidad. 2. Construye en ciclos verificables. 3. Consolida memoria.');
  await ask('soul.gesture', '2/5 SOUL — Gesto propio / personalidad', 'Pendiente de definir.');

  const registered = [...readRegistry().brains, ...readCerebroRegistry().brains];
  const ids = [...new Set(registered.map((b) => b.id))];
  console.log(`3/5 Cerebro: a) usar registrado${ids.length ? ` (${ids.join(', ')})` : ''}; b) crear Brain v2 en carpeta nueva/random; c) vincular carpeta existente`);
  const choice = await askRaw('3/5 Elegí a/b/c', 'b');
  if (choice.toLowerCase() === 'a') {
    await ask('brain.id', '3/5 brain.id registrado', ids[0] ?? 'personal');
    await ask('brain.project', '3/5 slug del proyecto dentro del cerebro', config.project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
    config.brain.existing = true;
  } else {
    const defaultId = choice.toLowerCase() === 'c' ? 'local' : config.project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await ask('brain.id', '3/5 brain.id ("local" si vive dentro del repo)', defaultId);
    await ask('brain.path', '3/5 carpeta del cerebro (ej. ./.brain o cualquier ruta)', './.brain');
    await ask('brain.project', '3/5 slug del proyecto', config.project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
    config.brain.existingFolder = choice.toLowerCase() === 'c';
  }

  const runtimeOptions = arch.runtime_options ?? [arch.default_runtime];
  const runtimeDefault = runtimeOptions.includes(arch.default_runtime) ? arch.default_runtime : runtimeOptions[0];
  await ask('stack.runtime', `4/5 Runtime (${runtimeOptions.join('|')})`, runtimeDefault);
  const fwDefault = arch.frameworks?.default ?? arch.frameworks_by_runtime?.[config.stack.runtime]?.[0] ?? 'cli';
  await ask('stack.framework', '4/5 Framework', fwDefault);
  if (config.project.archetype === 'landing') {
    const vgpu = await askRaw('4/5 ¿Usa vgpu / escena visual pesada? (s/n)', 'n');
    if (bool(vgpu)) config.stack.visual_craft = ['vgpu'];
  }
  config.stack.infra ??= {};
  config.stack.infra.hosting = await askRaw('4/5 Hosting', arch.default_infra.hosting);
  config.stack.infra.database = await askRaw('4/5 Base de datos/Auth', arch.default_infra.database);
  config.stack.infra.analytics = await askRaw('4/5 Analytics', config.project.public_facing ? arch.default_infra.analytics : 'none');

  const targets = await askRaw('5/5 Agentes objetivo separados por coma', 'devin,claude,codex,orca');
  config.agents ??= {};
  config.agents.targets = targets.split(',').map((s) => s.trim()).filter(Boolean);
  rl.close();
  return config;
}

function absoluteBrainRoot(dir: string, brainPath: string) {
  return path.isAbsolute(brainPath) ? brainPath : path.resolve(dir, brainPath);
}
export async function runInit(argv: string[]): Promise<void> {
  const { positional, flags } = parseArgs(argv);
  const dir = resolveDir(positional[0] ?? flag(flags, 'dir', '.'));
  fs.mkdirSync(dir, { recursive: true });
  let config = await loadConfig(flag(flags, 'config'));
  if (!has(flags, 'yes') && !flag(flags, 'config') && process.stdin.isTTY) config = await interactive(config);
  const explicitBrainPath = config.brain?.path;
  const manifest = makeManifest(config);
  if (manifest.brain.id !== 'local') delete manifest.brain.path;
  else manifest.brain.path = './.brain';

  const manifestFile = path.join(dir, 'kbuild.yaml');
  if (fs.existsSync(manifestFile)) throw new Error(`Ya existe kbuild.yaml en ${dir}; usá kbuild import o eliminá manualmente`);
  saveYaml(manifestFile, manifest);
  scaffoldArtifacts(dir, manifest, true, { ...(config.soul ?? {}), ...(config.design ?? {}), ...(config.sketch ?? {}) });

  const registryFile = flag(flags, 'registry') || undefined;
  let brainRoot: string;
  let layout = config.brain?.layout ?? 'single';
  if (manifest.brain.id === 'local') {
    brainRoot = path.join(dir, '.brain');
  } else if (explicitBrainPath) {
    brainRoot = absoluteBrainRoot(dir, explicitBrainPath);
    if (!has(flags, 'no-register')) registerBrain({ id: manifest.brain.id, path: brainRoot, layout }, registryFile ?? defaultRegistryPath());
  } else {
    const existing = findBrain(manifest.brain.id, registryFile);
    if (!existing) throw new Error(`brain.id '${manifest.brain.id}' no está registrado; pasá brain.path para crearlo o usá --registry correcto`);
    brainRoot = path.isAbsolute(existing.path) ? existing.path : path.resolve(existing.path);
    layout = existing.layout ?? 'projects';
  }
  initBrain({
    root: brainRoot,
    id: manifest.brain.id,
    project: manifest.brain.project ?? manifest.project.slug,
    layout,
    projectName: manifest.project.name,
    registryFile,
    noRegister: true
  });
  const adapted = syncAdapters(dir, manifest);
  console.log(`kbuild init listo en ${dir}`);
  console.log(`Archivos/adapters: kbuild.yaml, SOUL.md, ${adapted.join(', ')}`);
  console.log('\nPrompt para agente:\nUsá la skill kbuild. Leé kbuild.yaml, SOUL.md y el INDEX del cerebro; ejecutá `kbuild stage plan --strict`, corré `kbuild skills assess` para evaluar skills iniciales con la persona y proponé el próximo paso verificable.');
}
