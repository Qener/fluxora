import { useState } from 'react';
import { INSTRUMENTS, MASTERS, MODES, RACKS, THEMES } from '../engine/library/index.ts';
import { HELP, type HelpId } from '../help/content.ts';
import { CHAPTERS, GLOSSARY } from '../help/manual.ts';
import { titleOf, type Topic } from '../help/system.ts';
import { useApp } from './context.ts';
import { IconButton } from './Icon.tsx';
import { CHOICES } from './params.ts';

/** Okno pomocy ⓘ. Leży nad interfejsem i nie dotyka silnika: nagrywanie, sesja i looper grają dalej. */
export function HelpCard() {
  const app = useApp();
  const { help } = app;
  if (!help.topic) return null;
  const v = help.view(help.topic);
  const e = v.entry;
  return (
    <div className="veil" onClick={() => help.close()}>
      <div className="card help" role="dialog" aria-label={'Pomoc: ' + v.title} onClick={(ev) => ev.stopPropagation()}>
        <header>
          <h3>{v.title}</h3>
          {v.tag && <small>{v.tag}</small>}
          <IconButton icon="close" label="Zamknij pomoc" onClick={() => help.close()} />
        </header>
        <div className="scroll">
          <p className="lead">{e.d}</p>
          <p>{e.fx}</p>
          {(e.lo || e.hi) && (
            <dl className="ends">
              <dt>Nisko</dt>
              <dd>{e.lo}</dd>
              <dt>Wysoko</dt>
              <dd>{e.hi}</dd>
            </dl>
          )}
          <dl>
            <dt>Przykład</dt>
            <dd>{e.ex}</dd>
            {e.range && (
              <>
                <dt>Zakresy</dt>
                <dd>{e.range}</dd>
              </>
            )}
            {e.with && (
              <>
                <dt>Powiązania</dt>
                <dd>{e.with}</dd>
              </>
            )}
          </dl>
        </div>
        {v.note && <p className="note">{v.note}</p>}
        {v.samples.length > 0 && (
          <footer>
            {v.samples.map((s) => (
              <button
                key={s.label}
                type="button"
                className={'btn mini' + (help.playing === s.label ? ' on' : help.loading === s.label ? ' wait' : '')}
                aria-label={(help.playing === s.label ? 'Zatrzymaj: ' : 'Odsłuch: ') + s.label}
                onClick={() => void help.play(s)}
              >
                {help.playing === s.label ? '■ ' : '▶ '}
                {s.label}
              </button>
            ))}
          </footer>
        )}
      </div>
    </div>
  );
}

interface Hit {
  key: string;
  title: string;
  tag: string;
  text: string;
  topic?: Topic;
}
const ALL: Hit[] = [
  ...CHAPTERS.map((c) => ({ key: 'c' + c.id, title: c.title, tag: 'Instrukcja', text: c.text.join(' ') })),
  ...(Object.keys(HELP) as HelpId[]).map((id) => ({
    key: 'h' + id,
    title: titleOf(id),
    tag:
      { patch: 'Dźwięk', layer: 'Warstwa', perf: 'Gra', fx: 'Efekt', vis: 'Obraz', tonal: 'Strojenie' }[
        id.split('.')[0]
      ] ?? 'Funkcja',
    text: [HELP[id].d, HELP[id].fx, HELP[id].ex].join(' '),
    topic: { kind: 'entry', id } as Topic
  })),
  ...CHOICES['patch.eng'].options.map(([id, n]) => ({
    key: 'e' + id,
    title: n,
    tag: 'Technika syntezy',
    text: 'synteza',
    topic: { kind: 'engine', id } as Topic
  })),
  ...MODES.map((item) => ({
    key: 'm' + item.id,
    title: item.name,
    tag: 'Tryb gry',
    text: item.d + item.u,
    topic: { kind: 'mode', item } as Topic
  })),
  ...INSTRUMENTS.map((item) => ({
    key: 'i' + item.id,
    title: item.name,
    tag: item.cat,
    text: item.d + item.u,
    topic: { kind: 'instrument', item } as Topic
  })),
  ...MASTERS.map((item) => ({
    key: 's' + item.id,
    title: item.name,
    tag: 'Zestaw',
    text: item.d + item.u,
    topic: { kind: 'master', item } as Topic
  })),
  ...RACKS.map((item) => ({
    key: 'r' + item.id,
    title: item.name,
    tag: 'Efekty',
    text: item.d + item.u,
    topic: { kind: 'rack', item } as Topic
  })),
  ...THEMES.map((item) => ({
    key: 't' + item.id,
    title: item.name,
    tag: 'Motyw obrazu',
    text: item.d + item.u,
    topic: { kind: 'theme', item } as Topic
  })),
  ...GLOSSARY.map(([t, text]) => ({ key: 'g' + t, title: t, tag: 'Słownik', text }))
];
/** Wyszukiwanie bez znaków diakrytycznych i wielkości liter. */
export const fold = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');
const INDEX = ALL.map((h) => ({ h, title: fold(h.title), text: fold(h.tag + ' ' + h.text) }));

export function Manual() {
  const app = useApp();
  const [q, setQ] = useState('');
  const [part, setPart] = useState<'guide' | 'params' | 'words'>('guide');
  if (!app.help.manual) return null;
  const words = fold(q).split(/\s+/).filter(Boolean);
  const found = words.length
    ? INDEX.map((x) => ({
        h: x.h,
        n: words.every((w) => x.title.includes(w) || x.text.includes(w))
          ? words.every((w) => x.title.includes(w))
            ? 2
            : 1
          : 0
      }))
        .filter((x) => x.n)
        .sort((a, b) => b.n - a.n)
        .slice(0, 60)
        .map((x) => x.h)
    : null;
  const row = (h: Hit) =>
    h.topic ? (
      <button key={h.key} type="button" className="hit" onClick={() => app.info(h.topic!)}>
        <b>{h.title}</b>
        <small>{h.tag}</small>
      </button>
    ) : (
      <div key={h.key} className="hit txt">
        <b>{h.title}</b>
        <small>{h.tag}</small>
        <p>{h.text}</p>
      </div>
    );
  return (
    <div className="veil" onClick={() => app.help.showManual(false)}>
      <div className="card manual" role="dialog" aria-label="Pomoc" onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>Pomoc</h3>
          <IconButton icon="close" label="Zamknij pomoc" onClick={() => app.help.showManual(false)} />
        </header>
        <input
          type="search"
          id="help-search"
          placeholder="Szukaj: rezonans, pogłos, harfa…"
          aria-label="Szukaj w pomocy"
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
        />
        {!found && (
          <div className="seg">
            {(
              [
                ['guide', 'Instrukcja'],
                ['params', 'Parametry i funkcje'],
                ['words', 'Słownik']
              ] as const
            ).map(([k, n]) => (
              <button
                key={k}
                type="button"
                className={k === part ? 'sel' : ''}
                aria-pressed={k === part}
                onClick={() => setPart(k)}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        <div className="scroll">
          {found ? (
            found.length ? (
              found.map(row)
            ) : (
              <p>Nic nie pasuje. Spróbuj krótszego słowa.</p>
            )
          ) : part === 'guide' ? (
            CHAPTERS.map((c) => (
              <section key={c.id}>
                <h4>{c.title}</h4>
                {c.text.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </section>
            ))
          ) : part === 'params' ? (
            ALL.filter((h) => h.key[0] === 'h' || h.key[0] === 'e').map(row)
          ) : (
            <dl>
              {GLOSSARY.map(([t, d]) => (
                <div key={t}>
                  <dt>{t}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </div>
  );
}
