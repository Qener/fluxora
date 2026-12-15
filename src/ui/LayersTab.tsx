import { useApp } from './context.ts';
import { Controls, Head } from './controls.tsx';
import { Icon, IconButton } from './Icon.tsx';
import { CHOICES, GROUPS } from './params.ts';

export function LayersTab() {
  const app = useApp();
  const s = app.state;
  const zones = Object.fromEntries(CHOICES['layer.zone'].options) as Record<string, string>;
  return (
    <>
      <div className="bar">
        <Head topic="layers" name="Warstwy">
          Warstwy {s.layers.length} z 4
        </Head>
      </div>
      {s.layers.map((l, i) => (
        <div key={i} className={'lay' + (i === s.sel ? ' sel' : '')}>
          <button type="button" className="name" aria-pressed={i === s.sel} onClick={() => app.settings.select(i)}>
            <b>
              {i + 1}. {l.name}
            </b>
            <small>{zones[l.zone]}</small>
          </button>
          <IconButton icon="swap" label={'Zmień instrument warstwy ' + (i + 1)} onClick={() => app.pickInstrument(i)} />
          <button
            type="button"
            className={'btn mini' + (l.mute ? ' on' : '')}
            aria-pressed={l.mute}
            aria-label={'Wycisz warstwę ' + (i + 1)}
            onClick={() => app.settings.editLayer(i, { mute: !l.mute })}
          >
            Wycisz
          </button>
          <IconButton
            icon="close"
            label={'Usuń warstwę ' + (i + 1)}
            disabled={s.layers.length < 2}
            onClick={() => app.settings.removeLayer(i)}
          />
        </div>
      ))}
      {s.layers.length < 4 && (
        <button type="button" className="btn wide" onClick={() => app.pickInstrument(null)}>
          <Icon name="plus" />
          Dodaj warstwę
        </button>
      )}
      <Head>
        Warstwa {s.sel + 1}: {s.layer.name}
      </Head>
      <Controls ids={GROUPS.layer} />
    </>
  );
}
