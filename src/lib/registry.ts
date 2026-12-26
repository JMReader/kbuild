import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadYaml, saveYaml } from './yaml.js';
import type { BrainEntry, BrainRegistry } from '../types.js';

export const defaultRegistryPath = () => path.join(os.homedir(), '.kbuild', 'brains.yaml');
const cerebroRegistryPath = () => path.join(os.homedir(), '.cerebro', 'brains.yaml');

function normalize(raw: any): BrainRegistry {
  if (!raw) return { brains: [] };
  if (Array.isArray(raw.brains)) return { brains: raw.brains.filter((b: any) => b?.id && b?.path) };
  if (raw.brains && typeof raw.brains === 'object') return { brains: Object.entries(raw.brains).map(([id, v]: any) => typeof v === 'string' ? { id, path: v } : { id, ...(v as object) } as BrainEntry) };
  return { brains: [] };
}
export function readRegistry(file = defaultRegistryPath()): BrainRegistry {
  return fs.existsSync(file) ? normalize(loadYaml(file)) : { brains: [] };
}
export function readCerebroRegistry(): BrainRegistry {
  const file = cerebroRegistryPath();
  return fs.existsSync(file) ? normalize(loadYaml(file)) : { brains: [] };
}
export function findBrain(id: string, registryFile = defaultRegistryPath()): BrainEntry | null {
  if (id === 'local') return { id, path: './.brain', layout: 'single' };
  return readRegistry(registryFile).brains.find((b) => b.id === id) ?? readCerebroRegistry().brains.find((b) => b.id === id) ?? null;
}
export function registerBrain(entry: BrainEntry, registryFile = defaultRegistryPath()): void {
  const registry = readRegistry(registryFile);
  const rest = registry.brains.filter((b) => b.id !== entry.id);
  fs.mkdirSync(path.dirname(registryFile), { recursive: true });
  saveYaml(registryFile, { brains: [...rest, entry] });
}
