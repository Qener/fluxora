import { useEffect, useRef, useState } from 'react';
import mark from '../assets/mark.webp';
import { BLOOM_AT } from '../engine/welcome-sound.ts';
import { useApp } from './context.ts';
import { type Ribbons, ribbons } from './ribbons.ts';

// Ekran startowy: wstęgi, znak, napis i przycisk są osobnymi warstwami. Po wejściu znika z drzewa i zwalnia GPU.

/** Napis jako krzywe: ostry w każdym rozmiarze i niezależny od czcionek. */
const Wordmark = () => (
  <svg className="wm" viewBox="126 738 1002 106" role="img" aria-label="FLUXORA">
    <defs>
      <linearGradient id="wm-o" gradientUnits="userSpaceOnUse" x1="700" y1="748" x2="790" y2="834">
        <stop offset="0" stopColor="#19e3ff" />
        <stop offset=".5" stopColor="#6c8cff" />
        <stop offset="1" stopColor="#ff4fe0" />
      </linearGradient>
      <linearGradient id="wm-a" gradientUnits="userSpaceOnUse" x1="1062" y1="765" x2="1112" y2="832">
        <stop offset="0" stopColor="#fff" />
        <stop offset="1" stopColor="#ff5ae6" />
      </linearGradient>
    </defs>
    <path d="M141 829V781Q141 753 169 753H243M141 796H230M281 753V801Q281 829 309 829H363M398 753V801Q398 829 426 829H473Q501 829 501 801V753M534 753L649 829M649 753L534 829M846 829V781Q846 753 874 753H928Q953 753 953 775.5Q953 798 928 798H874M908 800L952 829M984 829L1040 760Q1050 748 1060 760" />
    <path d="M1056 756L1113 829" stroke="url(#wm-a)" />
    <rect x={677} y={753} width={132} height={76} rx="34" stroke="url(#wm-o)" />
  </svg>
);
const LEAVE_MS = 420;

export function WelcomeScreen() {
  const app = useApp();
  const [gone, setGone] = useState(app.started);
  const cv = useRef<HTMLCanvasElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  const bg = useRef<Ribbons | null>(null);
  const still = !app.state.welcomeAnim || matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    bg.current =
      cv.current &&
      ribbons(
        cv.current,
        () => play.current?.getBoundingClientRect(),
        still,
        () => app.welcome.level,
        app.core.device.visual
      );
    let bloom: ReturnType<typeof setTimeout>;
    const flash = () => {
      clearTimeout(bloom);
      bloom = setTimeout(() => bg.current?.burst(), BLOOM_AT * 1000);
    };
    flash();
    app.welcome.onBloom = flash;
    if (app.state.welcomeSound && app.state.sound) void app.welcome.play();
    return () => {
      clearTimeout(bloom);
      app.welcome.onBloom = undefined;
      bg.current?.dispose();
    };
  }, []);
  if (gone) return null;
  return (
    <section
      id="welcome"
      className={(still ? 'still' : '') + (app.started ? ' leave' : '')}
      aria-label="FLUXORA"
      onPointerUp={() => app.welcome.unlock()}
    >
      <canvas ref={cv} aria-hidden="true" />
      <div className="brand">
        <img src={mark} alt="" width={880} height={621} draggable={false} />
        <Wordmark />
      </div>
      <button
        ref={play}
        id="play"
        type="button"
        aria-label="Graj: otwórz instrument"
        disabled={app.started}
        onClick={() => {
          bg.current?.burst();
          app.start();
          setTimeout(() => setGone(true), still ? 0 : LEAVE_MS);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.2 5.2v13.6L19 12z" />
        </svg>
      </button>
      <p className="by">BY KARLBYTE</p>
    </section>
  );
}
