import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { LOCKS, type LockId, STYLES, type StyleId } from '../engine/generator.ts';
import { INSTRUMENTS, MASTERS, RACKS } from '../engine/library/index.ts';
import { FAMILIES, FAMILY, MOODS, synths } from '../engine/library/moods.ts';
import { SAMPLES } from '../engine/samples.ts';
import type { InstrumentDef, MasterDef } from '../engine/types.ts';
import { useApp } from './context.ts';
import { Button, Head, Info, Item } from './controls.tsx';
import { orb } from './format.ts';
import { fold } from './fold.ts';
import { IconButton } from './Icon.tsx';
import { isParam, PARAMS } from './params.ts';

// Moduł Brzmienia: biblioteka z filtrami, ulubione, ostatnie, własne i generator.

/** Z czego składa się zestaw: instrumenty i efekt. */
const recipe = (m: MasterDef) => {
  const inst = m.inst.map((x) => INSTRUMENTS.find((i) => i.id === (typeof x === 'string' ? x : x[0]))?.name);
  return `${inst.join(' + ')}, ${RACKS.find((r) => r.id === m.fx)?.name}`;
};
/** Opis w jednym zdaniu, bez kropki na końcu. */
const brief = (d: string) => d.split(/(?<=\.)\s/)[0].replace(/\.$/, '');

function Heart({ id, name }: { id: string; name: string }) {
  const app = useApp();
  const on = app.shelf.has(id);
  return (
    <IconButton
      icon={on ? 'hearted' : 'heart'}
      className={'del' + (on ? ' love' : '')}
      label={(on ? 'Usuń z ulubionych: ' : 'Dodaj do ulubionych: ') + name}
      onClick={() => app.favorite(id)}
    />
  );
}
function SetRow({ m }: { m: MasterDef }) {
  const app = useApp();
  return (
    <Item
      name={m.name}
      text={recipe(m)}
      on={m.id === app.state.presetId}
      dot={orb(app.lib.vis(m.vis).pal)}
      onClick={() => app.loadSet(m.id)}
    >
      <Info topic={{ kind: 'master', item: m }} name={m.name} />
      <Heart id={'s:' + m.id} name={m.name} />
    </Item>
  );
}
function InstRow({ i }: { i: InstrumentDef }) {
  const app = useApp();
  const s = app.state;
  return (
    <Item
      name={i.name}
      text={brief(i.d)}
      icon="note"
      on={s.layers.length === 1 && !s.presetId && i.id === s.layer.inst}
      onClick={() => app.playInst(i.id)}
    >
      <Info topic={{ kind: 'instrument', item: i }} name={i.name} />
      <Heart id={'i:' + i.id} name={i.name} />
    </Item>
  );
}
function OwnRow({ id }: { id: string }) {
  const app = useApp();
  const p = app.lib.user.find((x) => x.id === id);
  if (!p) return null;
  return (
    <Item
      name={p.name}
      text={p.set.layers.map((l) => l.name).join(' + ')}
      on={id === app.state.presetId}
      dot={orb(p.set.vis.pal)}
      onClick={() => app.loadSet(id)}
    >
      <Heart id={'s:' + id} name={p.name} />
      <IconButton icon="trash" label={'Usuń ' + p.name} onClick={() => app.removeSet(id)} />
    </Item>
  );
}
/** Brzmienie z klucza „s:id” albo „i:id”. Usunięte z biblioteki po prostu znika z listy. */
function ByKey({ k }: { k: string }) {
  const id = k.slice(2);
  const m = k[0] === 's' && MASTERS.find((x) => x.id === id);
  const i = k[0] === 'i' && INSTRUMENTS.find((x) => x.id === id);
  return m ? <SetRow m={m} /> : i ? <InstRow i={i} /> : <OwnRow id={id} />;
}

const GROUPS = [
  ...MOODS.map((m) => ({ id: m.id, name: m.name, cats: m.cats, masters: m.masters, ids: [] as string[] })),
  ...FAMILIES.map((f) => ({
    id: 'f:' + f.name,
    name: f.name,
    cats: [] as string[],
    masters: [] as string[],
    ids: f.ids
  }))
];
/** Zawężenie listy. Drugie dotknięcie znów pokazuje wszystko. */
const KINDS = [
  ['sets', 'Zestawy'],
  ['inst', 'Instrumenty']
] as const;
export function LibraryTab() {
  const app = useApp();
  const [q, setQ] = useState('');
  const find = fold(q.trim());
  const hit = (x: { name: string; d: string; u: string }) => fold(x.name + ' ' + x.d + ' ' + x.u).includes(find);
  const group = GROUPS.find((g) => g.id === app.mood) ?? GROUPS[0];
  const sets =
    app.kind === 'inst'
      ? []
      : find
        ? MASTERS.filter(hit)
        : group.masters.map((id) => MASTERS.find((m) => m.id === id)!);
  const blocks: [string, InstrumentDef[]][] =
    app.kind === 'sets'
      ? []
      : find
        ? [['Instrumenty', INSTRUMENTS.filter(hit)]]
        : group.ids.length
          ? [[group.name, group.ids.map((id) => INSTRUMENTS.find((i) => i.id === id)!)]]
          : group.cats.map((c) => [FAMILY[c], synths(c)]);
  const none = !sets.length && !blocks.some(([, l]) => l.length);
  return (
    <>
      <div className="row">
        <input
          type="search"
          id="easy-search"
          placeholder="Szukaj: harfa, bas, ciepły…"
          aria-label="Szukaj brzmienia"
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
        />
        <Button className={app.rolling ? 'wait' : ''} disabled={app.rolling} onClick={() => app.surprise()}>
          {app.rolling ? 'Losuję…' : 'Losuj'}
        </Button>
      </div>
      {!find && (
        <div className="chips line">
          {KINDS.map(([k, name]) => (
            <button
              key={k}
              type="button"
              className={'kind' + (app.kind === k ? ' on' : '')}
              aria-pressed={app.kind === k}
              onClick={() => app.setKind(app.kind === k ? 'all' : k)}
            >
              {name}
            </button>
          ))}
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              className={g === group ? 'sel' : ''}
              aria-pressed={g === group}
              onClick={() => app.setMood(g.id)}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}
      {sets.length > 0 && <Head topic="masters">Zestawy</Head>}
      {sets.map((m) => (
        <SetRow key={m.id} m={m} />
      ))}
      {blocks.map(
        ([name, l]) =>
          l.length > 0 && (
            <section key={name}>
              <Head>{name}</Head>
              {l.map((i) => (
                <InstRow key={i.id} i={i} />
              ))}
            </section>
          )
      )}
      {none && <p>{find ? 'Nic nie pasuje. Spróbuj krótszego słowa.' : 'W tej kategorii są tylko instrumenty.'}</p>}
    </>
  );
}
export function FavsTab() {
  const { favs } = useApp().shelf;
  return favs.length ? (
    <>
      {favs.map((k) => (
        <ByKey key={k} k={k} />
      ))}
    </>
  ) : (
    <Empty>Dotknij serca przy brzmieniu, a znajdziesz je tutaj.</Empty>
  );
}
export function RecentTab() {
  const { recent } = useApp().shelf;
  return recent.length ? (
    <>
      {recent.map((k) => (
        <ByKey key={k} k={k} />
      ))}
    </>
  ) : (
    <Empty>Tu pojawi się 20 ostatnio granych brzmień.</Empty>
  );
}
const Empty = ({ children }: { children: ReactNode }) => {
  const app = useApp();
  return (
    <>
      <p>{children}</p>
      <Button className="wide" onClick={() => app.show('library')}>
        Otwórz bibliotekę
      </Button>
    </>
  );
};
/** Zapis bieżącego brzmienia pod własną nazwą. */
export function SaveForm({ id, hint }: { id: string; hint?: string }) {
  const app = useApp();
  const [name, setName] = useState(hint ?? '');
  useEffect(() => {
    if (hint !== undefined) setName(hint);
  }, [hint]);
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        app.saveSet(name || app.soundName());
        setName('');
      }}
    >
      <input
        type="text"
        id={id}
        maxLength={28}
        placeholder={app.soundName()}
        aria-label="Nazwa brzmienia"
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
      />
      <button type="submit" className="btn on">
        Zapisz
      </button>
    </form>
  );
}
export function OwnTab() {
  const app = useApp();
  const { user } = app.lib;
  return (
    <>
      <Head>Zapisz bieżące brzmienie</Head>
      <SaveForm id="easy-name" />
      <Head>Moje zestawy</Head>
      {!user.length && <p>Ustaw dźwięk, jak lubisz, i zapisz go pod własną nazwą.</p>}
      {user.map((p) => (
        <OwnRow key={p.id} id={p.id} />
      ))}
      <Head topic="sample">Moje sample</Head>
      {!SAMPLES.list.length && <p>Sampel to Twój dźwięk z pliku albo mikrofonu, na którym zagrasz melodię.</p>}
      {SAMPLES.list.map((s) => (
        <Item
          key={s.id}
          name={s.name}
          text={(s.data.length / s.sr).toFixed(1).replace('.', ',') + ' s'}
          icon="note"
          on={app.state.layer.patch.eng === 'sample' && app.state.layer.patch.smp === s.id}
          onClick={() => app.playInst('smp:' + s.id)}
        />
      ))}
      <Button className="wide" onClick={() => app.addSampleFlow()}>
        Dodaj sampel w Kreatorze
      </Button>
    </>
  );
}

const STYLE_LIST = Object.entries(STYLES) as [StyleId, (typeof STYLES)[StyleId]][];
export function RandomTab() {
  const app = useApp();
  const single = [...app.locks].filter(isParam);
  return (
    <>
      <Head topic="generator">{app.rollName || 'Styl'}</Head>
      <div className="items">
        {STYLE_LIST.map(([id, st]) => (
          <div key={id} className={'it' + (id === app.style ? ' sel' : '')}>
            <button type="button" aria-pressed={id === app.style} onClick={() => app.setGenerator({ style: id })}>
              <span>
                <b>{st.name}</b>
              </span>
            </button>
            <Info topic={{ kind: 'style', name: st.name, d: st.d, u: st.u }} name={st.name} />
          </div>
        ))}
      </div>
      <div className="sl">
        <div className="hd">
          <label htmlFor="gen-amount">Intensywność</label>
          <Info topic="amount" name="Intensywność losowania" />
          <output className="val">{Math.round(app.amount * 100)}%</output>
        </div>
        <input
          type="range"
          id="gen-amount"
          min={0}
          max={100}
          value={Math.round(app.amount * 100)}
          style={{ '--v': app.amount * 100 + '%' } as CSSProperties}
          onChange={(e) => app.setGenerator({ amount: Number(e.currentTarget.value) / 100 })}
        />
      </div>
      <Button
        className={'wide on' + (app.rolling ? ' wait' : '')}
        disabled={app.rolling}
        onClick={() => void app.roll()}
      >
        {app.rolling ? 'Losuję i mierzę głośność…' : 'Losuj'}
      </Button>
      <Head topic="locks" name="Blokady">
        Nie zmieniaj
      </Head>
      <div className="chips line">
        {(Object.entries(LOCKS) as [LockId, readonly [string, string]][]).map(([id, [n]]) => (
          <button
            key={id}
            type="button"
            className={app.locks.has(id) ? 'sel' : ''}
            aria-pressed={app.locks.has(id)}
            onClick={() => app.lock(id)}
          >
            {n}
          </button>
        ))}
        {single.map((id) => (
          <button key={id} type="button" className="sel" aria-pressed onClick={() => app.lock(id)}>
            {PARAMS[id].label}
          </button>
        ))}
      </div>
      <Head>Zapisz wynik</Head>
      <SaveForm id="gen-name" hint={app.rollName} />
    </>
  );
}
