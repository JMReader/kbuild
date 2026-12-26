export function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { positional.push(arg); continue; }
    const eq = arg.indexOf('=');
    if (eq > 2) flags[arg.slice(2, eq)] = arg.slice(eq + 1);
    else {
      const key = arg.slice(2);
      if (key.startsWith('no-')) flags[key.slice(3)] = false;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) flags[key] = argv[++i];
      else flags[key] = true;
    }
  }
  return { positional, flags };
}
export const flag = (flags: Record<string, string | boolean>, key: string, fallback = ''): string => String(flags[key] ?? fallback);
export const has = (flags: Record<string, string | boolean>, key: string): boolean => flags[key] === true || flags[key] === 'true';
