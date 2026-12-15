import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { INSTRUMENTS, MASTERS, MODES, THEMES } from '../src/engine/library/index.ts';
import { SCALES } from '../src/engine/mapping.ts';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('Lista zmian zaczyna się od bieżącej wersji', () => {
  const { version } = JSON.parse(read('package.json'));
  assert.equal(read('CHANGELOG.md').match(/^## (\S+)/m)?.[1], version);
});
test('Opis w README zgadza się z aplikacją', () => {
  const text = read('README.md');
  for (const part of [
    `${INSTRUMENTS.length} instrumentów`,
    `${MASTERS.length} gotowych zestawów`,
    `${MODES.length} trybów gry`,
    `${Object.keys(SCALES).length} skal`,
    `${THEMES.length} motywów`,
    `### ${JSON.parse(read('package.json')).version}`
  ])
    assert.ok(text.includes(part), part);
});
