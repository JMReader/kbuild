import fs from 'node:fs';

export function renderTemplate(file: string, vars: Record<string, string | number | boolean | null | undefined>): string {
  const source = fs.readFileSync(file, 'utf8');
  const missing = new Set<string>();
  const rendered = source.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_all, key: string) => {
    const value = vars[key];
    if (value === undefined || value === null) { missing.add(key); return ''; }
    return String(value);
  });
  if (/\{\{\s*[\w.-]+\s*\}\}/.test(rendered)) throw new Error(`No se pudieron resolver placeholders en ${file}`);
  return rendered;
}
