import { useEffect, useMemo, useRef, useState } from 'react';
import { clamp, noteName } from '../engine/util.ts';
import { useApp } from './context.ts';

/** Linie nut i podpisy przy palcach. Podpisy zmieniają się w każdej klatce, więc idą wprost do DOM. */
export function StageOverlay() {
  const app = useApp();
  const tags = useRef<HTMLDivElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(innerWidth);
  useEffect(() => {
    const f = () => setWidth(innerWidth);
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, []);
  const { tonal, perf, guides } = app.state;
  const list = useMemo(
    () => app.core.mapping.guides(app.settings.prog),
    [tonal.root, tonal.scale, tonal.oct, tonal.octs, perf.snap, app.settings.prog.patch.shift]
  );
  const snap = perf.snap > 0;
  const gap = list.length > 1 ? (list[1].x - list[0].x) * width : 0;

  useEffect(() => {
    interface Tag {
      el: HTMLElement;
      note: string;
      line?: Element;
    }
    const open = new Map<string, Tag>();
    app.core.onLive = (e, m) => {
      let tag = open.get(e.id);
      if (e.type === 'up') {
        tag?.line?.classList.remove('on');
        tag?.el.remove();
        open.delete(e.id);
        return;
      }
      if (!tag) {
        const el = document.createElement('div');
        el.className = 'tag';
        el.append(document.createElement('b'), document.createElement('small'));
        tags.current?.append(el);
        open.set(e.id, (tag = { el, note: '' }));
      }
      const y = (1 - e.y) * innerHeight;
      const x = clamp(e.x * innerWidth, 34, innerWidth - 34);
      tag.el.style.transform = `translate(${x}px,${y < 130 ? y + 64 : y - 92}px)`;
      const note = noteName(m.midi);
      const cents = Math.round((m.midi - Math.round(m.midi)) * 100);
      if (tag.note !== note) tag.el.firstElementChild!.textContent = tag.note = note;
      const pure = app.state.perf.snap >= 0.995;
      tag.el.lastElementChild!.textContent = pure
        ? ''
        : (cents > 0 ? '+' : cents < 0 ? '−' : '±') + Math.abs(cents) + ' c';
      let near = 0;
      list.forEach((g, i) => {
        if (Math.abs(g.x - e.x) < Math.abs(list[near].x - e.x)) near = i;
      });
      const line = lines.current?.children[near];
      if (tag.line !== line) {
        tag.line?.classList.remove('on');
        line?.classList.add('on');
        tag.line = line;
      }
    };
    return () => {
      app.core.onLive = undefined;
      for (const t of open.values()) {
        t.el.remove();
        t.line?.classList.remove('on');
      }
    };
  }, [app, list]);

  return (
    <>
      <div id="guides" ref={lines} hidden={!guides} className={snap ? '' : 'free'} aria-hidden="true">
        {list.map((g) => (
          <i key={g.d} className={g.root ? 'root' : ''} style={{ left: g.x * 100 + '%' }}>
            {(g.root || (snap && gap > 30)) && <span>{noteName(g.midi)}</span>}
          </i>
        ))}
      </div>
      <div id="tags" ref={tags} aria-hidden="true" />
    </>
  );
}
