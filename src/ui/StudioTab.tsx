import { createElement, type CSSProperties, useEffect, useRef, useState } from 'react';
import { INSTRUMENTS, MASTERS, RACKS, THEMES } from '../engine/library/index.ts';
import { allGroups } from '../engine/library/moods.ts';
import { audible, progFor } from '../engine/recording/model.ts';
import { canRender } from '../engine/recording/offline-render.ts';
import type { MediaKind, Session, Track } from '../engine/types.ts';
import { clamp } from '../engine/util.ts';
import { canSave, host, isNative } from '../platform/native.ts';
import { useApp, useFrame } from './context.ts';
import type { AppController } from './controller.ts';
import { Button, Head, Info, Item, Pick, Switch } from './controls.tsx';
import { clock, orb } from './format.ts';
import { Icon, IconButton } from './Icon.tsx';

export function StudioTab() {
  const app = useApp();
  return app.view ? <SessionView key={app.view.id} s={app.view} /> : <Library />;
}

function Library() {
  const app = useApp();
  const { studio } = app;
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="row">
        <Button className="hot grow" onClick={() => void app.record()}>
          {studio.recording ? 'Zakończ nagranie' : 'Nagraj'}
        </Button>
        <Info topic="record" name="Nagrywanie" />
        <Button onClick={() => file.current?.click()}>Wczytaj sesję</Button>
        <Info topic="import" name="Wczytywanie sesji" />
        <input
          ref={file}
          type="file"
          id="session-file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (f) void app.importSession(f);
          }}
        />
      </div>
      {studio.visual.supported && (
        <Switch id="film" label="Nagrywaj też film" on={app.state.film} onChange={(v) => app.settings.set('film', v)} />
      )}
      {!studio.list.length && (
        <p>
          Nagranie zapisuje dźwięk z efektami prosto z silnika, bez mikrofonu, oraz każdy gest. Potem dograsz warstwy,
          zmienisz brzmienie ścieżek i wyeksportujesz całość.
        </p>
      )}
      {!studio.store.kept && <p>Brakuje miejsca na trwały zapis. Wyeksportuj sesje przed zamknięciem aplikacji.</p>}
      {studio.list.length > 0 && <Head>Nagrania</Head>}
      {studio.list.map((s) => {
        const on = studio.player.s === s && studio.player.state === 'play';
        return (
          <Item
            key={s.id}
            name={s.name}
            text={`${clock(s.dur)}, ścieżki: ${s.tracks.length}${s.loop ? ', pętla' : ''}${s.media?.video ? ', film' : ''}`}
            icon={s.loop ? 'loop' : 'studio'}
            on={on}
            onClick={() => app.openSession(s)}
          >
            <IconButton
              icon={on ? 'pause' : 'play'}
              className="del lit"
              label={(on ? 'Pauza: ' : 'Odtwórz: ') + s.name}
              onClick={() => app.playSession(s)}
            />
          </Item>
        );
      })}
      {host === 'claude' && createElement('claude-share')}
    </>
  );
}

function SessionView({ s }: { s: Session }) {
  const app = useApp();
  const { studio } = app;
  const { player } = studio;
  const idle = studio.mode === 'idle';
  const mine = player.s === s;
  const on = mine && player.state === 'play';
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 3500);
    return () => clearTimeout(t);
  }, [sure]);
  const edit = (
    <>
      {s.tracks.map((t, i) => (
        <TrackRow key={t.id} s={s} t={t} n={i} />
      ))}
      <Head topic="sessionFx" name="Efekty i obraz sesji">
        Efekty i obraz sesji
      </Head>
      <div className="grid">
        <Pick
          id="session-fx"
          label="Efekty całej sesji"
          value={RACKS.find((r) => r.name === s.master?.fxName)?.id ?? ''}
          groups={[{ items: [['', 'Efekty: nagrane'], ...RACKS.map((r) => [r.id, r.name] as const)] }]}
          onPick={(id) => {
            const r = RACKS.find((x) => x.id === id);
            studio.master(s, { fx: r ? { name: r.name, v: app.lib.fx(r.id) } : null });
          }}
        />
        <Pick
          id="session-vis"
          label="Obraz całej sesji"
          value={THEMES.find((t) => t.name === s.master?.visName)?.id ?? ''}
          groups={[
            {
              items: [['', 'Obraz: nagrany'], ...THEMES.map((t) => [t.id, t.name, orb(app.lib.vis(t.id).pal)] as const)]
            }
          ]}
          onPick={(id) => {
            const t = THEMES.find((x) => x.id === id);
            studio.master(s, { vis: t ? { name: t.name, v: app.lib.vis(t.id) } : null });
          }}
        />
      </div>
    </>
  );
  return (
    <>
      <div className="bar">
        {!app.full && <IconButton icon="back" label="Wszystkie nagrania" onClick={() => app.openSession(null)} />}
        <input
          type="text"
          id="session-name"
          maxLength={40}
          aria-label="Nazwa sesji"
          defaultValue={s.name}
          onBlur={(e) => studio.rename(s, e.currentTarget.value)}
        />
        <IconButton icon="undo" label="Cofnij zmianę" disabled={!studio.canUndo(s)} onClick={() => studio.undo(s)} />
      </div>
      <div className="row wrap">
        <Button className="on" onClick={() => app.playSession(s)}>
          <Icon name={on ? 'pause' : 'play'} />
          {on ? 'Pauza' : 'Odtwórz'}
        </Button>
        <Button disabled={!idle} onClick={() => app.overdub(s)}>
          Dograj warstwę
        </Button>
        <Info topic="overdub" name="Dogrywanie warstwy" />
        <Button
          className={mine && player.loop ? 'on' : ''}
          pressed={mine && player.loop}
          onClick={() => app.loopSession(s)}
        >
          Pętla
        </Button>
        <Info topic="sessionLoop" name="Pętla sesji" />
        {s.loop && (
          <Button disabled={!idle} onClick={() => app.openLoop(s)}>
            Otwórz w looperze
          </Button>
        )}
      </div>
      <Timeline s={s} />
      <Head topic="trackMix" name="Wyciszenie, solo i poziom">
        Mikser
      </Head>
      {edit}
      <Export s={s} />
      <div className="row wrap">
        <Button disabled={!idle} onClick={() => app.openSession(studio.duplicate(s))}>
          Duplikuj
        </Button>
        <Button disabled={!idle} onClick={() => (sure ? studio.remove(s) : setSure(true))}>
          {sure ? 'Na pewno usunąć?' : 'Usuń sesję'}
        </Button>
      </div>
    </>
  );
}

interface TrackRowProps {
  s: Session;
  t: Track;
  n: number;
}
function TrackRow({ s, t, n }: TrackRowProps) {
  const app = useApp();
  const { studio } = app;
  const [gain, setGain] = useState(t.gain);
  useEffect(() => setGain(t.gain), [t.gain]);
  const [pan, setPan] = useState(t.pan ?? 0);
  useEffect(() => setPan(t.pan ?? 0), [t.pan]);
  const recorded = new Set<string>();
  for (const c of t.clips) for (const e of c.ev) if (e[1] === 'd') recorded.add(s.progs[e[8]].name);
  const own = app.lib.user.map((p) => ({ id: p.id, name: p.name }));
  const name = t.instrument?.name;
  const inst = INSTRUMENTS.find((i) => i.name === name);
  const set = [...own, ...MASTERS].find((m) => m.name === name);
  const value = !name ? '' : inst && t.instrument?.layers?.length === 1 ? 'i:' + inst.id : set ? 's:' + set.id : 'x';
  const commit = () => {
    if (gain !== t.gain || pan !== (t.pan ?? 0))
      studio.edit(s, () => {
        t.gain = gain;
        t.pan = pan;
      });
  };
  const fader = (
    id: string,
    label: string,
    v: number,
    min: number,
    max: number,
    show: string,
    set: (v: number) => void
  ) => (
    <div className="sl">
      <div className="hd">
        <label htmlFor={id + '-' + t.id}>{label}</label>
        <output className="val">{show}</output>
      </div>
      <input
        type="range"
        id={id + '-' + t.id}
        min={min * 1000}
        max={max * 1000}
        value={Math.round(v * 1000)}
        style={{ '--v': ((v - min) / (max - min)) * 100 + '%' } as CSSProperties}
        onChange={(e) => set(Number(e.currentTarget.value) / 1000)}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
    </div>
  );
  const flip = (k: 'mute' | 'solo') =>
    studio.edit(s, () => {
      t[k] = !t[k];
    });
  return (
    <section className={'trk' + (audible(s, t) ? '' : ' off')} style={{ '--c': TRACK_COLORS[n % 6] } as CSSProperties}>
      <header>
        <span>
          <b>{t.name}</b>
        </span>
        <button
          type="button"
          className={'tog' + (t.mute ? ' m' : '')}
          aria-pressed={t.mute}
          aria-label={'Wycisz: ' + t.name}
          onClick={() => flip('mute')}
        >
          M
        </button>
        <button
          type="button"
          className={'tog' + (t.solo ? ' s' : '')}
          aria-pressed={t.solo}
          aria-label={'Solo: ' + t.name}
          onClick={() => flip('solo')}
        >
          S
        </button>
        <IconButton
          icon="trash"
          label={'Usuń ścieżkę ' + t.name}
          onClick={() =>
            studio.edit(s, () => {
              s.tracks = s.tracks.filter((x) => x !== t);
            })
          }
        />
      </header>
      <Pick
        id={'in-' + t.id}
        label={'Brzmienie: ' + t.name}
        value={value}
        groups={[
          {
            items: [
              ['', 'Nagrane: ' + [...recorded].slice(0, 2).join(', ')],
              ...(value === 'x' ? [['x', name ?? ''] as const] : [])
            ]
          },
          { label: 'Zestawy', items: [...own, ...MASTERS].map((m) => ['s:' + m.id, m.name] as const) },
          ...allGroups('i:')
        ]}
        onPick={(v) => studio.instrument(s, t, app.trackSound(v))}
      />
      <div className="grid">
        {fader('g', 'Głośność', gain, 0, 1.5, Math.round(gain * 100) + '%', (v) => {
          setGain(v);
          if (studio.player.s === s) app.core.audio?.laneGain(t.id, v);
        })}
        {fader('p', 'Panorama', pan, -1, 1, side(pan), setPan)}
      </div>
    </section>
  );
}
const TRACK_COLORS = ['#35d6ff', '#ff5ad9', '#ffd35a', '#5fe3a1', '#8f7bff', '#ff8a4c'];
const side = (v: number) => (Math.abs(v) < 0.02 ? 'środek' : Math.round(Math.abs(v) * 100) + (v < 0 ? '% L' : '% P'));

/** Oś czasu: podgląd nut i przewijanie. Przyszły edytor klipów dostanie te same dane. */
function Timeline({ s }: { s: Session }) {
  const app = useApp();
  const head = useRef<HTMLElement>(null);
  const { player } = app.studio;
  const at = () => (player.s === s ? Math.min(1, player.time() / s.dur) : 0);
  useFrame(app, () => {
    if (head.current) head.current.style.left = at() * 100 + '%';
  });
  return (
    <div>
      <div
        className="tl"
        role="slider"
        tabIndex={0}
        aria-label="Oś czasu"
        aria-valuemin={0}
        aria-valuemax={Math.round(s.dur)}
        aria-valuenow={Math.round(at() * s.dur)}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          app.seek(s, clamp((e.clientX - r.left) / r.width));
        }}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
          if (d) app.seek(s, clamp(at() + d / Math.max(1, s.dur)));
        }}
      >
        {s.tracks.map((t) => (
          <Lane key={t.id} app={app} s={s} t={t} />
        ))}
        <i id="head-line" ref={head} />
      </div>
      <div className="tm">
        <small>0:00</small>
        <Info topic="timeline" name="Oś czasu" />
        <small>{clock(s.dur)}</small>
      </div>
    </div>
  );
}
function Lane({ app, s, t }: { app: AppController; s: Session; t: Track }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawLane(ref.current, app, s, t);
  }, [t, t.instrument, t.clips, s.dur]);
  return <canvas ref={ref} width={900} height={88} className={audible(s, t) ? '' : 'off'} />;
}
function drawLane(c: HTMLCanvasElement, app: AppController, s: Session, t: Track) {
  const g = c.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, c.width, c.height);
  const segments: { x0: number; m0: number; x1: number; m1: number; y: number; color: string }[] = [];
  const open = new Map<number, { x: number; m: number }>();
  let lo = 200;
  let hi = 0;
  for (const clip of t.clips)
    for (const e of clip.ev) {
      const p = progFor(s, t, e[8]);
      const m = app.core.mapping.pitch(e[3], p);
      const x = ((clip.start + e[0] - clip.offset) / s.dur) * c.width;
      lo = Math.min(lo, m);
      hi = Math.max(hi, m);
      const l = open.get(e[2]);
      const color = p.pal[Math.min(3, Math.floor(e[3] * 4))];
      if (l && e[1] !== 'd') segments.push({ x0: l.x, m0: l.m, x1: x, m1: e[1] === 'u' ? l.m : m, y: e[4], color });
      if (e[1] === 'u') open.delete(e[2]);
      else open.set(e[2], { x, m });
    }
  const range = Math.max(6, hi - lo);
  const Y = (m: number) => c.height / 2 - ((m - (hi + lo) / 2) / range) * (c.height - 24);
  g.lineCap = 'round';
  for (const q of segments) {
    g.strokeStyle = q.color;
    g.lineWidth = 4 + q.y * 9;
    g.beginPath();
    g.moveTo(q.x0, Y(q.m0));
    g.lineTo(q.x1, Y(q.m0));
    if (q.m1 !== q.m0) g.lineTo(q.x1, Y(q.m1));
    g.stroke();
  }
}

function Export({ s }: { s: Session }) {
  const app = useApp();
  const { studio, saved, saving } = app;
  const media = s.media ?? {};
  const render = canRender();
  const work = studio.busy ?? (saving && { label: 'Zapisuję ' + saving.name, p: saving.p });
  if (work)
    return (
      <>
        <h2>Eksport</h2>
        <p>{work.label}</p>
        <progress max={1} value={work.p} />
      </>
    );
  return (
    <>
      <Head topic="export" name="Eksport">
        Zapisz
      </Head>
      {!canSave() && <p>Zapis plików nie jest dostępny w tym widoku. Otwórz stronę w claude.ai, aby eksportować.</p>}
      <div className="row wrap">
        {(render || (media.wav && !s.edited)) && (
          <Button onClick={() => void app.export(() => studio.exportWav(s))}>WAV</Button>
        )}
        {media.small && !s.edited && (
          <Button onClick={() => void app.export(() => studio.exportMedia(s, 'small'))}>
            {media.small.includes('mp4') ? 'M4A' : 'WebM'}
          </Button>
        )}
        {render && s.tracks.length > 0 && (
          <Button onClick={() => void app.export(() => studio.exportStems(s))}>Osobne ścieżki</Button>
        )}
        {media.video && <Button onClick={() => void app.export(() => studio.exportMedia(s, 'video'))}>Film</Button>}
        <Button onClick={() => void app.export(() => studio.exportSession(s))}>Plik sesji</Button>
        {studio.visual.supported && app.state.visual && (
          <>
            <Button onClick={() => app.makeFilm(s)}>{media.video ? 'Nagraj film ponownie' : 'Utwórz film'}</Button>
            <Info topic="makeFilm" name="Tworzenie filmu" />
          </>
        )}
      </div>
      {saved ? (
        <div className="item">
          <span className="main">
            <span>
              <b>{saved.filename}</b>
              <small>{saved.place}</small>
            </span>
          </span>
          {isNative && <Button onClick={() => app.share()}>Udostępnij</Button>}
        </div>
      ) : (
        <p>
          {isNative
            ? 'Dźwięk trafia do folderu Muzyka, film do Filmy, reszta do Pobrane.'
            : host === 'claude'
              ? 'WAV i osobne ścieżki są w archiwum ZIP.'
              : 'Pliki trafiają do folderu Pobrane.'}
        </p>
      )}
      {media.video && <Media s={s} kind="video" />}
      {media.wav && (
        <>
          <p>{s.edited ? 'Pierwotne nagranie na żywo, sprzed zmian:' : 'Nagranie na żywo:'}</p>
          <Media s={s} kind="wav" />
        </>
      )}
    </>
  );
}
function Media({ s, kind }: { s: Session; kind: MediaKind }) {
  const app = useApp();
  const [url, setUrl] = useState('');
  useEffect(() => {
    let u = '';
    let gone = false;
    void app.studio.store.media(s.id, kind).then((b) => {
      if (b && !gone) setUrl((u = URL.createObjectURL(b)));
    });
    return () => {
      gone = true;
      if (u) URL.revokeObjectURL(u);
    };
  }, [s.id, kind, s.media?.[kind]]);
  if (!url) return null;
  const pause = () => app.studio.player.pause();
  return kind === 'video' ? (
    <video src={url} controls playsInline preload="metadata" onPlay={pause} />
  ) : (
    <audio src={url} controls preload="metadata" onPlay={pause} />
  );
}
