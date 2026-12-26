import fs from 'node:fs';
import YAML from 'yaml';

export function loadYaml<T>(file: string): T {
  return YAML.parse(fs.readFileSync(file, 'utf8')) as T;
}
export function saveYaml(file: string, value: unknown): void {
  fs.writeFileSync(file, YAML.stringify(value, { lineWidth: 0 }));
}
export function parseYaml<T>(text: string): T {
  return YAML.parse(text) as T;
}
