import { useEffect, useRef } from 'react';
import { HANDS, type Style, STYLES } from '../hand/engine.ts';
import { useApp, useFrame } from './context.ts';
import { Button, Field, Head } from './controls.tsx';
import { Knob } from './MotionTab.tsx';

// Granie dłonią przed aparatem: panel ustawień i szkielet dłoni na polu gry.

const STATE = {
  off: 'Włącz aparat',
  camera: 'Czekam na aparat…',
  model: 'Uruchamiam śledzenie…',
  on: 'Wyłącz aparat'
} as const;
const pct = (v: number) => Math.round(v * 100) + '%';

export function HandTab() {
  const app = useApp();
  const { air } = app.core;
  const { config: c } = air;
  const info = useRef<HTMLParagraphElement>(null);
  const at = useRef(0);
  useFrame(app, () => {
    const now = performance.now();
    if (!info.current || now - at.current < 300) return;
    at.current = now;
    const n = air.hands.length;
    const text = `${n ? (n === 1 ? 'Widzę dłoń' : 'Widzę dwie dłonie') : 'Nie widzę dłoni'}. ${Math.round(air.fps)} kl./s, ${Math.round(air.ms)} ms na klatkę${air.gpu ? '' : ', bez karty graficznej'}.`;
    if (info.current.textContent !== text) info.current.textContent = text;
  });
  const waiting = air.state === 'camera' || air.state === 'model';
  return (
    <>
      <Head topic="hand">Graj dłonią (beta)</Head>
      <p>
        Połóż telefon na stole ekranem do góry i trzymaj otwartą dłoń 20–40 cm nad nim. W bok zmieniasz dźwięk, od
        siebie {c.style === 'theremin' ? 'robisz głośniej' : 'zmieniasz barwę'}, a pięść wycisza.
      </p>
      <Button className={'wide air' + (air.active ? '' : ' on')} onClick={() => void app.playAir(!air.active)}>
        {waiting ? STATE[air.state] + ' Anuluj' : STATE[air.state]}
      </Button>
      {air.error && <p role="alert">{air.error}</p>}
      {air.state === 'on' && (
        <>
          <Preview stream={air.stream} />
          <p ref={info} />
          {air.dark && <p>Jest ciemno, więc śledzenie może się gubić. Zapal światło nad telefonem.</p>}
        </>
      )}
      <div className="grid">
        <Field
          id="hand.style"
          label="Sposób grania"
          value={c.style}
          options={Object.entries(STYLES)}
          onChange={(v) => air.edit({ style: v as Style })}
        />
        <Field
          id="hand.count"
          label="Ile dłoni"
          value={String(c.hands)}
          options={[
            ['1', 'Jedna'],
            ['2', 'Dwie']
          ]}
          onChange={(v) => air.edit({ hands: v === '1' ? 1 : 2 })}
        />
        <Knob
          id="hand.reach"
          label="Zasięg"
          value={c.reach}
          min={0.4}
          max={1}
          show={pct}
          onChange={(reach) => air.edit({ reach })}
        />
        <Knob
          id="hand.smooth"
          label="Wygładzanie"
          value={c.smooth}
          min={0}
          max={1}
          show={pct}
          onChange={(smooth) => air.edit({ smooth })}
        />
      </div>
      <p>Obraz z aparatu jest liczony w telefonie i nigdzie nie jest zapisywany ani wysyłany.</p>
    </>
  );
}
/** Lustrzany podgląd: pokazuje, czy dłoń mieści się w kadrze. */
function Preview({ stream }: { stream: MediaStream | null }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.srcObject = stream;
    void v.play().catch(() => {});
    return () => {
      v.srcObject = null;
    };
  }, [stream]);
  return <video className="handcam" ref={video} muted playsInline aria-label="Podgląd z aparatu" />;
}

const BONES = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [0, 17]
];
/** Szkielet dłoni nad cieczą. Rysowany w każdej klatce, więc omija Reacta. */
export function AirHandsView() {
  const app = useApp();
  const { air } = app.core;
  const ref = useRef<HTMLCanvasElement>(null);
  const clean = useRef(true);
  const shown = useRef({ n: 0, since: 0 });
  useFrame(app, () => {
    const cv = ref.current;
    if (!cv || (air.state !== 'on' && clean.current)) return;
    const g = cv.getContext('2d')!;
    const r = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth;
    const H = innerHeight;
    if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) {
      cv.width = Math.round(W * r);
      cv.height = Math.round(H * r);
    }
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, W, H);
    clean.current = air.state !== 'on';
    if (clean.current) return;
    g.lineCap = g.lineJoin = 'round';
    for (const h of air.hands) {
      const { color } = HANDS[h.slot];
      const unit = Math.min(0.5, Math.max(0.16, h.size)) * Math.min(W, H) * 0.6;
      const p = h.points.map(([x, y]) => [h.x * W + x * unit, (1 - h.y) * H + y * unit]);
      g.globalAlpha = h.playing ? 0.95 : 0.4;
      g.strokeStyle = color;
      g.lineWidth = h.playing ? 3 : 2;
      g.beginPath();
      for (const b of BONES) b.forEach((i, n) => (n ? g.lineTo(p[i][0], p[i][1]) : g.moveTo(p[i][0], p[i][1])));
      g.stroke();
      g.fillStyle = '#fff';
      for (const [x, y] of p) {
        g.beginPath();
        g.arc(x, y, h.playing ? 4 : 3, 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    // podpowiedź dopiero po chwili bez dłoni, żeby nie migała
    const now = performance.now();
    if (air.hands.length !== shown.current.n) shown.current = { n: air.hands.length, since: now };
    if (!air.hands.length && now - shown.current.since > 1500) {
      g.font = '600 17px Sora, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.fillText(
        air.dark ? 'Za ciemno. Zapal światło nad telefonem' : 'Pokaż otwartą dłoń nad telefonem',
        W / 2,
        H * 0.4
      );
    }
  });
  return <canvas id="air" ref={ref} aria-hidden="true" />;
}
