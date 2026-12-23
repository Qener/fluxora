import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HELP } from '../src/help/content.ts';
import { slideTo } from '../src/ui/drag.ts';
import { ELSEWHERE, find, PLACES } from '../src/ui/find.ts';
import { homeOf, MODULES, tabDef, TABS, tabsOf } from '../src/ui/nav.ts';
import { FEATURES, GROUPS } from '../src/ui/params.ts';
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
  }
});
test('każda strona jest w menu, czyli dwa dotknięcia od instrumentu', () => {
  assert.deepEqual(Object.keys(MODULES).flatMap(tabsOf).sort(), Object.keys(TABS).sort());
  assert.match(read('src/ui/NavCenter.tsx'), /tabsOf\(id\)\.map/);
});
test('wyszukiwarka zna miejsce każdej funkcji i każdego parametru', () => {
  const placed = Object.values(PLACES).flat();
  assert.equal(new Set(placed).size, placed.length);
  assert.deepEqual([...placed, ...ELSEWHERE].sort(), Object.keys(FEATURES).sort());
  for (const t of Object.keys(PLACES)) assert.ok(t in TABS, t);
  for (const id of Object.values(GROUPS).flat())
    assert.ok(
      find(id.split('.')[0] === 'fx' ? 'efekty' : 'kreator', () => false, 9999)
        .concat(find('wizualizacje', () => false, 9999))
        .some((h) => h.what.id === id),
      id
    );
});
test('wyszukiwarka: bez polskich znaków, najlepsze na górze, potoczne nazwy', () => {
  const first = (q) => find(q)[0]?.what.id;
  assert.equal(first('harfa'), 'i:harfa');
  assert.equal(first('tempo'), 'bpm');
  assert.equal(first('strefy'), 'zones');
  assert.ok(find('poglos').some((h) => h.what.id === 'fx.rev'));
  assert.ok(find('kamera').some((h) => h.what.id === 'hand'));
  assert.deepEqual(find('  '), []);
  assert.deepEqual(find('qwxz'), []);
  assert.ok(!find('tempo', (w) => w.id === 'bpm').some((h) => h.what.id === 'bpm'));
});
test('suwak liczy przesunięcie, a nie miejsce dotknięcia', () => {
  assert.equal(slideTo(500, 0, 160, 0, 1000), 500);
  assert.equal(slideTo(500, 80, 160, 0, 1000), 1000);
  assert.equal(slideTo(0, -40, 160, -100, 100), -50);
  assert.equal(slideTo(500, -999, 160, 0, 1000), 0);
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
