import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initBrain, classifyImpact, writeSession, wikiNeedsPromotion, promoteToWiki, lintBrain } from '../lib/brain.js';
import { readRegistry } from '../lib/registry.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kbuild-brain-test-'));

test('inicializa Brain v2 en carpeta random y registra en registry explícito', () => {
  const root = tmp(); const registry = path.join(tmp(), 'brains.yaml');
  initBrain({ root, id: 'random', project: 'demo', registryFile: registry });
  for (const rel of ['.brain-config.yaml', 'RUMBO.md', 'TLDR.md', 'INDEX.md', 'sessions', 'wiki/INDEX.md', 'references/INDEX.md']) assert.ok(fs.existsSync(path.join(root, rel)), rel);
  assert.equal(readRegistry(registry).brains[0].path, root);
});

test('clasifica impacto zero/capture/medium/high y zero no escribe', () => {
  assert.equal(classifyImpact('impacto zero: solo lectura'), 'zero');
  assert.equal(classifyImpact('capture idea suelta'), 'capture');
  assert.equal(classifyImpact('avance parcial'), 'medium');
  assert.equal(classifyImpact('deploy alto impacto'), 'high');
  const root = tmp(); initBrain({ root, id: 'x', project: 'x', noRegister: true });
  const result = writeSession({ projectRoot: root, brainId: 'x', project: 'x', topic: 'ruido', impact: 'zero' });
  assert.equal(result.written, false);
  assert.equal(fs.readdirSync(path.join(root, 'sessions')).length, 0);
});

test('detecta repetición 2x, promueve a wiki y lint atrapa secretos', () => {
  const root = tmp(); initBrain({ root, id: 'x', project: 'x', noRegister: true });
  writeSession({ projectRoot: root, brainId: 'x', project: 'x', topic: 'RLS tenants', impact: 'medium', body: 'Primera repetición.' });
  writeSession({ projectRoot: root, brainId: 'x', project: 'x', topic: 'RLS tenants', impact: 'medium', body: 'Segunda repetición.' });
  assert.equal(wikiNeedsPromotion(root, 'RLS tenants'), true);
  const wiki = promoteToWiki({ projectRoot: root, topic: 'RLS tenants' });
  assert.ok(fs.existsSync(wiki));
  assert.ok(fs.readFileSync(path.join(root, 'wiki', 'INDEX.md'), 'utf8').includes('rls-tenants.md'));
  assert.equal(lintBrain(root).ok, true);
  fs.appendFileSync(path.join(root, 'TLDR.md'), '\nsk-' + '123456789012345678901234567890' + '\n');
  assert.equal(lintBrain(root).ok, false);
});
