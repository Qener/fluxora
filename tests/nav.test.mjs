import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HELP } from '../src/help/content.ts';
import { FULL, homeOf, MODULES, SHORTCUTS, tabDef, TABS, tabsOf } from '../src/ui/nav.ts';
import { Shelf } from '../src/ui/shelf.ts';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('każdy moduł ma stronę startową, a każda zakładka moduł i opis', () => {
  for (const id of Object.keys(MODULES)) {
    assert.ok(tabsOf(id).length > 0, id);
    assert.equal(tabDef(homeOf(id)).module, id);
  }
  for (const [id, t] of Object.entries(TABS)) {
    assert.ok(t.module in MODULES, id);
    if (t.help) assert.ok(t.help in HELP, id);
    if (t.quick) assert.ok(id in FULL, `${id}: szybki panel prowadzi do pełnej strony`);
  }
  for (const [id] of SHORTCUTS) assert.ok(id in TABS);
});
test('kluczowe miejsca są najwyżej dwa dotknięcia od instrumentu', () => {
  // menu + kafelek albo skrót
  const near = new Set([
    ...Object.keys(MODULES).map(homeOf),
    ...SHORTCUTS.map(([id]) => id),
    'library',
    'qfx',
    'qmotion'
  ]);
  for (const id of ['library', 'fx', 'pads', 'feel', 'looper', 'studio', 'setup', 'easy', 'look'])
    assert.ok(near.has(id), id);
});
test('każda zakładka ma widok, a docs/MENU_TREE.md opisuje całe menu', () => {
  const app = read('src/ui/App.tsx');
  const views = app.slice(app.indexOf('const VIEWS'), app.indexOf('};'));
  const tree = read('docs/MENU_TREE.md');
  for (const [id, t] of Object.entries(TABS)) {
    assert.match(views, new RegExp(`\\b${id}: \\w+`), id);
    assert.ok(tree.includes(t.name), t.name);
  }
  for (const m of Object.values(MODULES)) assert.ok(tree.includes(m.name), m.name);
});
test('przejście między stronami nie dotyka dźwięku, nagrywania ani Bluetooth', () => {
  const src = read('src/ui/controller.ts');
  const body = (name) => src.slice(src.indexOf(`\n  ${name}(`), src.indexOf('\n  }', src.indexOf(`\n  ${name}(`)));
  for (const f of ['show', 'close', 'toggle', 'expand', 'setNav', 'setClean'])
    assert.doesNotMatch(body(f), /startAudio|studio|looper|devices|disconnect|record/, f);
});
test('ulubione i ostatnie: kolejność, limit, trwałość i usuwanie', () => {
  const m = new Map();
  const store = { get: (k, d) => m.get(k) ?? d, set: (k, v) => !!m.set(k, v) };
  const s = new Shelf(store);
  for (let i = 0; i < 30; i++) s.used('i:' + i);
  s.used('i:20');
  assert.equal(s.recent.length, 20);
  assert.equal(s.recent[0], 'i:20');
  assert.equal(new Set(s.recent).size, 20);
  s.toggle('s:a');
  s.toggle('s:b');
  s.toggle('s:a');
  assert.deepEqual(new Shelf(store).favs, ['s:b']);
  s.forget('s:b');
  assert.deepEqual(new Shelf(store).favs, []);
  assert.deepEqual(new Shelf({ get: () => 'popsute', set: () => true }).recent, []);
});
