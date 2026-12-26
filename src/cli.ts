#!/usr/bin/env node
import { runInit } from './commands/init.js';
import { runImport } from './commands/import.js';
import { runStage } from './commands/stage.js';
import { runBrain } from './commands/brain.js';
import { runUiSkills } from './commands/ui-skills.js';
import { runDoctor } from './commands/doctor.js';
import { runEval } from './commands/eval.js';
import { runSkills } from './commands/skills.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const version = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')).version;
const help = `kbuild ${version}

Uso: kbuild <comando> [opciones]

Comandos:
  init [dir] [--config <json|file>] [--yes] [--registry <file>]
  import [dir] [--config <json|file>] [--yes] [--registry <file>] [--force]
  stage <init|plan|build|review|deploy|close> [--dir <path>] [--strict] [--json]
  brain <init|resolve|status|session|lint|promote> [opciones]
  ui-skills sync [--dir <path>] [--check] [--json]
  skills <list|add|assess> [opciones]
  doctor [--dir <path>] [--json]
  eval [--dir <path>] [--rubric] [--json]
  --help, --version
`;
async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === '--help' || command === '-h') { console.log(help); return; }
  if (command === '--version' || command === '-v') { console.log(version); return; }
  const commands: Record<string, (argv: string[]) => Promise<void>> = {
    init: runInit, import: runImport, stage: runStage, brain: runBrain,
    'ui-skills': runUiSkills, doctor: runDoctor, eval: runEval, skills: runSkills
  };
  const fn = commands[command];
  if (!fn) throw new Error(`Comando desconocido: ${command}\n\n${help}`);
  await fn(rest);
}
main().catch((error) => { console.error(`error: ${error.message}`); process.exitCode = 1; });
