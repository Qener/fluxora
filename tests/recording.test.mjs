import test from 'node:test';
import assert from 'node:assert/strict';
import { GestureRecorder } from '../src/engine/recording/gesture-recorder.ts';
import {
  loopLength,
  makeSession,
  makeTrack,
  migrateV1,
  progFor,
  sceneAt,
  timeline,
  toEvent,
  validate
} from '../src/engine/recording/model.ts';
import { crc32, wavHeader, zip } from '../src/engine/recording/export.ts';

const prog = (n) => ({ name: n, patch: { gate: false }, tonal: { root: 0 }, pal: ['#000000'] }),
  P = prog('A'),
  g = (type, id, x, o = {}) => ({ type, id, x, y: 0.5, speed: 0, swirl: 0, press: 0, prog: P, src: 'live', ...o });
const take = () => {
  let t = 0;
  const r = new GestureRecorder();
  r.start(() => t);
  r.capture(g('down', 'a', 0.1));
  t = 1;
  r.capture(g('move', 'a', 0.2));
  t = 1.5;
  r.capture(g('down', 'L', 0.7, { src: 'loop', lane: 'loop1' }));
  r.param('fx.rev', 0.5);
  t = 2;
  r.capture(g('up', 'a', 0.2));
  t = 3;
  return { r, out: r.stop() };
};

test('nagranie gestów rozdziela źródła na ścieżki i domyka trwające nuty', () => {
  const { out } = take();
  assert.deepEqual(
    out.tracks.map((t) => t.name),
    ['Partia 1', 'Looper 1']
  );
  assert.equal(out.dur, 3);
  const l = out.tracks[1].clips[0].ev;
  assert.equal(l.at(-1)[1], 'u');
  assert.equal(l.at(-1)[0], 3);
  assert.deepEqual(out.automation, [{ t: 1.5, k: 'param', p: 'fx.rev', v: 0.5 }]);
});
test('nuta trwająca przed startem zaczyna się od początku, a obcy koniec jest pomijany', () => {
  const r = new GestureRecorder();
  r.start(() => 0.2);
  r.capture(g('up', 'x', 0.1));
  r.capture(g('move', 'y', 0.1));
  const o = r.stop();
  assert.equal(o.tracks[0].clips[0].ev[0][1], 'd');
  assert.equal(o.tracks[0].clips[0].ev.length, 2);
});
test('dogrywanie w pętli dzieli nutę na granicy okrążenia', () => {
  let t = 3.5;
  const r = new GestureRecorder();
  r.start(() => t);
  r.end = 4;
  r.capture(g('down', 'a', 0.1));
  t = 0.3;
  r.capture(g('up', 'a', 0.1));
  const ev = r.stop().tracks[0].clips[0].ev.map((e) => [e[0], e[1]]);
  assert.deepEqual(ev, [
    [0, 'd'],
    [0.3, 'u'],
    [3.5, 'd'],
    [4, 'u']
  ]);
});
test('zmiana instrumentu nie rusza gestów i zachowuje skalę', () => {
  const { out } = take(),
    s = makeSession(out),
    t = s.tracks[0],
    before = JSON.stringify(t.clips);
  t.instrument = { name: 'B', patch: { gate: true }, pal: ['#ffffff'] };
  const e = toEvent(
    timeline(s).find((x) => x.tr === t),
    s
  );
  assert.equal(e.prog.patch.gate, true);
  assert.equal(e.prog.tonal, s.progs[0].tonal);
  assert.equal(JSON.stringify(t.clips), before);
  assert.equal(progFor(s, t, 0), progFor(s, t, 0));
});
test('przycięty i przesunięty klip gra poprawnie (podstawa edytora)', () => {
  const s = makeSession(take().out),
    c = s.tracks[0].clips[0];
  s.tracks.pop();
  c.offset = 0.5;
  c.dur = 1;
  c.start = 10;
  const q = timeline(s).filter((x) => x.tr);
  assert.deepEqual(
    q.map((x) => [x.t, x.k]),
    [
      [10.5, 'd'],
      [11, 'u']
    ]
  );
});
test('automatyka efektów składa się krok po kroku, a efekty sesji mają pierwszeństwo', () => {
  const s = makeSession({});
  let a = sceneAt(s, null, { k: 'scene', v: { fx: { rev: 0.1, echo: 0 }, vis: {}, bpm: 90 } });
  a = sceneAt(s, a, { k: 'param', p: 'fx.rev', v: 0.9 });
  assert.deepEqual([a.fx.rev, a.fx.echo, a.bpm], [0.9, 0, 90]);
  s.master = { fx: { rev: 0 }, vis: {} };
  assert.equal(sceneAt(s, a, { k: 'param', p: 'fx.rev', v: 1 }).fx.rev, 0);
});
test('długość pętli to pełne ćwierćnuty, a przy pulsach takty', () => {
  const s = makeSession({ dur: 2.2, bpm: 120, progs: [P] });
  assert.equal(loopLength(s), 2.5);
  s.progs = [{ patch: { gate: true } }];
  assert.equal(loopLength(s), 4);
});
test('sesje z wersji 0.1 wczytują się', () => {
  const s = migrateV1({
    id: 's1',
    name: 'Sesja 16:30',
    date: 5,
    dur: 2,
    progs: [P],
    snaps: [{ bpm: 100, fx: {}, vis: {} }],
    ev: [
      [0, 's', 0],
      [0, 'm', 'L6', 0.2, 0.4, 0, 0, 0, 0],
      [0.1, 'd', 'g3', 0.3, 0.6, 0, 0, 0, 0],
      [0.5, 'u', 'g3', 0.3, 0.6, 0, 0, 0, 0]
    ]
  });
  assert.equal(s.tracks.length, 2);
  assert.equal(timeline(s).filter((x) => x.k === 'd').length, 2);
  validate(structuredClone(s));
});
test('uszkodzony plik sesji jest odrzucany', () => {
  for (const b of [
    null,
    {},
    { v: 2 },
    { ...makeSession({}), tracks: [makeTrack('x', [[0, 'd', 0, 0.1, 0.1, 0, 0, 0, 4]], 1)] }
  ])
    assert.throws(() => validate(b));
});
test('WAV i ZIP mają poprawne nagłówki', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const v = new DataView(wavHeader(400, 48000));
  assert.equal(v.getUint32(24, true), 48000);
  assert.equal(v.getUint32(40, true), 400);
  const z = await zip([{ name: 'ą.wav', blob: new Blob(['abc']) }]);
  assert.ok(z.size > 100);
});
