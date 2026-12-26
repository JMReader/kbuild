import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const pkgPath = (...parts: string[]) => path.join(packageRoot, ...parts);
export const resolveDir = (dir = '.') => path.resolve(process.cwd(), dir);
