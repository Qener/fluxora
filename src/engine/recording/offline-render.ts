import type { Automation, Scene, Session, Track } from '../types.ts';
import { AudioEngine } from '../audio.ts';
import { MappingEngine } from '../mapping.ts';
import { Transport } from '../transport.ts';
import { audible, sceneAt, timeline, toEvent } from './model.ts';
// Offline Renderer: odtwarza sesję w przyspieszeniu na tym samym silniku i oddaje bezstratny dźwięk
// z AKTUALNYMI instrumentami. Może wyrenderować całość albo jedną ścieżkę.

export const canRender = () => {
  try {
    return 'suspend' in OfflineAudioContext.prototype;
  } catch {
    return false;
  }
};
export async function renderSession(
  s: Session,
  {
    track = null,
    master = 0.8,
    progress
  }: { track?: Track | null; master?: number; progress?: (p: number) => void } = {}
) {
  let scene: Scene | null = null;
  const q = timeline(s),
    M = new MappingEngine(),
    sr = 44100,
    tail = Math.min(
      6,
      1.5 +
        Math.max(...s.automation.map((a: Automation) => (a.k === 'scene' ? a.v.fx.revT : 0)), s.master?.fx?.revT || 0)
    ),
    total = s.dur + tail;
  const ac = new OfflineAudioContext(2, Math.ceil(total * sr), sr),
    en = new AudioEngine(ac);
  en.fx.instant = true;
  const tr = new Transport(() => ac.currentTime, s.bpm),
    pre = 0.06;
  const apply = (a: Automation) => {
    scene = sceneAt(s, scene, a);
    if (scene.bpm !== tr.bpm) tr.setBpm(scene.bpm);
    en.fx.apply(scene.fx, scene.bpm);
  };
  let i = 0;
  for (let x = q[i]; x?.a && x.t <= 0; x = q[++i]) apply(x.a);
  tr.origin = pre - (s.beat0 * 60) / tr.bpm;
  tr.resync();
  tr.onStep((n, t) => en.step(n, t));
  en.fx.n.master.gain.value = master ** 1.5 * 1.5;
  for (const t of s.tracks) en.laneGain(t.id, t.gain);
  const ok = s.tracks.filter((t) => (track ? t === track : audible(s, t))),
    live = new Set();
  const pump = () => {
    const h = ac.currentTime + 0.06 - pre;
    while (i < q.length && q[i].t <= h) {
      const x = q[i++];
      if (x.a) {
        apply(x.a);
        continue;
      }
      if (!ok.includes(x.tr)) continue;
      const e = toEvent(x, s),
        m = M.map(e, e.prog),
        t = pre + x.t;
      if (x.k === 'u') {
        en.off(e.id, t);
        live.delete(e.id);
      } else if (live.has(e.id)) en.move(e.id, m, t);
      else {
        live.add(e.id);
        en.on(e.id, e.prog, m, t, e.lane, e.finger);
      }
    }
    tr.tick();
    en.tick(0.1);
  };
  pump();
  const step = 0.04;
  let n = 1;
  const next = () => {
    const t = n++ * step;
    if (t >= total - 0.05) return;
    ac.suspend(t).then(() => {
      try {
        pump();
      } catch (e) {
        console.error(e);
      }
      if (n % 12 === 0) progress?.(t / total);
      next();
      ac.resume();
    });
  };
  next();
  const b = await ac.startRendering();
  progress?.(1);
  return b;
}
