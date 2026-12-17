import assert from 'node:assert/strict';
import test from 'node:test';
import { Looper, validLoop } from '../src/engine/looper.ts';
import { validate } from '../src/engine/recording/model.ts';

function setup() {
  const sent = [];
  const transport = { beat: 0, origin: 0, clock: () => 0, resync() {}, beatAt: () => transport.beat, timeAt: () => 0 };
  const core = { transport, settings: { state: { metro: false } }, audio: null, input: (e) => sent.push(e) };
  const loop = new Looper(core);
  const prog = { name: 'Test', perf: { gate: false }, layers: [], patch: {}, tonal: {}, pal: [] };
  const g = (type) => loop.capture({ type, id: 'a', x: 0.5, y: 0.5, speed: 0, swirl: 0, press: 0, prog, src: 'live' });
  const record = () => {
    loop.toggle();
    g('down');
    transport.beat = 1;
    g('up');
    transport.beat = 3.9;
    loop.toggle();
  };
  return { loop, core, sent, transport, g, record };
}

test('Ten sam przycisk wyłącza i włącza gotową pętlę', () => {
  const { loop, transport, record, sent } = setup();
  record();
  assert.equal(loop.state, 'play');
  assert.equal(loop.len, 4);
  loop.toggle();
  assert.equal(loop.state, 'stop');
  sent.length = 0;
  transport.beat = 20;
  loop.tick();
  assert.equal(sent.length, 0, 'wyłączona pętla milczy');
  assert.equal(loop.layers.length, 1, 'i niczego nie traci');
  loop.toggle();
  assert.equal(loop.state, 'play');
  loop.tick();
  assert.equal(sent[0]?.type, 'down', 'włączona zaczyna od początku');
});
test('Dogrywanie, anulowanie warstwy i usuwanie', () => {
  const { loop, record, g } = setup();
  record();
  loop.toggle();
  loop.dub();
  assert.equal(loop.state, 'over');
  g('down');
  loop.cancel();
  assert.equal(loop.state, 'play');
  assert.equal(loop.layers.length, 1);
  loop.dub();
  g('down');
  g('up');
  loop.toggle();
  assert.equal(loop.layers.length, 2);
  loop.remove(1);
  loop.remove(0);
  assert.equal(loop.state, 'empty');
});
test('Anulowanie przed pierwszym dotykiem i w trakcie pierwszej warstwy', () => {
  const { loop, g } = setup();
  loop.toggle();
  loop.toggle();
  assert.equal(loop.state, 'empty');
  loop.toggle();
  g('down');
  loop.cancel();
  assert.equal(loop.state, 'empty');
});

// --- Looper 2.0 ---
test('dogrywanie trwa wiele okrążeń: gotowy gest wraca już w następnym', () => {
  const { loop, transport, record, g, sent } = setup();
  record();
  transport.beat = 4.2;
  loop.dub();
  g('down');
  transport.beat = 4.6;
  g('up');
  sent.length = 0;
  transport.beat = 8.2;
  loop.tick();
  const lanes = new Set(sent.filter((e) => e.type === 'down').map((e) => e.lane));
  assert.equal(lanes.size, 2, 'słychać pierwszą warstwę i nową, jeszcze nagrywaną');
  loop.toggle();
  assert.equal(loop.layers.length, 2);
});
test('odliczanie: pętla rusza po takcie, spóźniony i przedwczesny palec trafiają na początek', () => {
  const { loop, transport, g } = setup();
  loop.setOptions({ count: 1, bars: 2 });
  loop.toggle();
  assert.equal(loop.state, 'count');
  assert.ok(loop.counting(0) && !loop.counting(4));
  transport.beat = 2;
  g('down');
  g('up');
  transport.beat = 3.8;
  g('down');
  transport.beat = 4.01;
  loop.tick();
  assert.equal(loop.state, 'rec');
  transport.beat = 5;
  g('up');
  transport.beat = 12.01;
  loop.tick();
  assert.equal(loop.state, 'play', 'po dwóch taktach zamyka się sama');
  assert.equal(loop.len, 8);
  assert.equal(loop.layers[0].strokes.length, 1, 'nuta z odliczania nie wchodzi do pętli');
  assert.equal(loop.layers[0].strokes[0].s, 0);
});
test('wyciszenie, solo i ponowne nagranie warstwy', () => {
  const { loop, transport, record, g, sent } = setup();
  record();
  loop.dub();
  g('down');
  g('up');
  loop.toggle();
  const heard = () => {
    sent.length = 0;
    transport.beat += 4;
    loop.tick();
    return new Set(sent.filter((e) => e.type === 'down').map((e) => e.lane)).size;
  };
  transport.beat = 8;
  assert.equal(heard(), 2);
  loop.edit(0, { solo: true });
  assert.equal(heard(), 1);
  loop.edit(0, { solo: false, mute: true });
  assert.equal(heard(), 1);
  loop.mute(0);
  const { color } = loop.layers[0];
  loop.edit(0, { gain: 0.4, name: 'Bas' });
  loop.dub(0);
  assert.equal(loop.audible(loop.layers[0]), false, 'stara wersja milczy podczas nagrywania');
  loop.cancel();
  assert.equal(loop.audible(loop.layers[0]), true, 'a po anulowaniu wraca');
  loop.dub(0);
  g('down');
  g('up');
  const old = loop.layers[0];
  loop.toggle();
  assert.equal(loop.layers.length, 2);
  assert.notEqual(loop.layers[0], old);
  assert.deepEqual([loop.layers[0].name, loop.layers[0].gain, loop.layers[0].color], ['Bas', 0.4, color]);
  loop.restore();
  assert.equal(loop.layers[0], old, 'poprzednią wersję można przywrócić');
});
test('cofnięcie ostatniej warstwy, także jedynej, i przywrócenie', () => {
  const { loop, record } = setup();
  record();
  loop.undo();
  assert.equal(loop.state, 'empty');
  assert.ok(loop.canRestore);
  loop.restore();
  assert.equal(loop.state, 'play');
  assert.equal(loop.len, 4);
  loop.clear();
  assert.equal(loop.layers.length, 0);
  loop.restore();
  assert.equal(loop.layers.length, 1);
});
test('wyrównanie do ósemek przesuwa tylko początek nuty', () => {
  const { loop, transport, g } = setup();
  loop.setOptions({ q: 2 });
  loop.toggle();
  g('down');
  transport.beat = 0.3;
  g('up');
  transport.beat = 1.58;
  g('down');
  transport.beat = 1.9;
  g('up');
  transport.beat = 3.9;
  loop.toggle();
  const s = loop.layers[0].strokes[1];
  assert.equal(s.s, 1.5);
  assert.ok(Math.abs(s.ev.at(-1)[0] - 0.32) < 0.001);
});
test('limit warstw zależy od telefonu', () => {
  const { loop, core, record, g } = setup();
  core.device = { audio: 0 };
  record();
  for (let i = 0; i < 2; i++) {
    assert.ok(loop.dub());
    g('down');
    g('up');
    loop.toggle();
  }
  assert.ok(loop.full);
  assert.equal(loop.dub(), false);
  assert.equal(loop.state, 'play');
});
test('pętla jako sesja: ścieżki, powtórzenia, miks i powrót do loopera', () => {
  const { loop, core, transport, record, g } = setup();
  transport.bpm = 120;
  core.settings.snapshot = () => ({ fx: {}, vis: {}, bpm: 120 });
  record();
  loop.dub();
  g('down');
  g('up');
  loop.toggle();
  loop.edit(1, { pan: -0.5, gain: 0.7, mute: true });
  const s = loop.toSession(4, 'Pętla 1');
  assert.equal(s.dur, 8);
  assert.equal(s.tracks.length, 2);
  assert.equal(s.tracks[0].clips[0].ev.filter((e) => e[1] === 'd').length, 4);
  assert.deepEqual([s.tracks[1].pan, s.tracks[1].gain, s.tracks[1].mute], [-0.5, 0.7, true]);
  for (const t of s.tracks) {
    const open = new Set();
    for (const e of t.clips[0].ev) {
      assert.ok(e[0] >= 0 && e[0] <= s.dur);
      e[1] === 'u' ? open.delete(e[2]) : open.add(e[2]);
    }
    assert.equal(open.size, 0, 'żadna nuta nie wisi');
  }
  const file = validate(JSON.parse(JSON.stringify(s)));
  assert.ok(validLoop(file));
  const other = setup();
  assert.ok(other.loop.load(file));
  assert.equal(other.loop.state, 'play');
  assert.deepEqual(
    other.loop.layers.map((l) => [l.name, l.pan, l.mute, l.strokes.length]),
    loop.layers.map((l) => [l.name, l.pan, l.mute, l.strokes.length])
  );
  file.loop.layers[0].strokes[0].prog = 99;
  assert.ok(!validLoop(file), 'uszkodzona pętla z pliku odpada');
});
