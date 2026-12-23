import { useApp } from './context.ts';

// Samouczek: karta u góry ekranu. Nie zasłania pola gry, a kroki zaliczają prawdziwe gesty.

const STEPS: { title: string; text: string; ghost?: string }[] = [
  { title: 'Przesuń palcem w bok', text: 'W prawo dźwięk jest wyższy, w lewo niższy.', ghost: 'side' },
  { title: 'Teraz w górę i w dół', text: 'Tak zmieniasz barwę albo głośność.', ghost: 'up' },
  { title: 'Dołóż drugi palec', text: 'Każdy palec gra osobną nutę. Razem tworzą akord.', ghost: 'two' },
  { title: 'Zmień brzmienie', text: 'Otwórz „Brzmienia” na dole i dotykaj nazw. Każda od razu zagra.' },
  {
    title: 'Stwórz własne',
    text: 'Dotknij czterech kwadratów w lewym górnym rogu, wybierz stronę z rzędu Kreator i zmień cokolwiek. Każdy wybór gra.'
  },
  {
    title: 'Nagraj się',
    text: 'Czerwone „Nagraj” zaczyna i kończy nagranie. „Pętla” powtarza to, co zagrasz, i tym samym przyciskiem ją wyłączysz.'
  }
];
/** To samo dla pilota. */
const KEYS: Partial<Record<number, { title: string; text: string }>> = {
  0: {
    title: 'Naciśnij OK, a potem strzałkę w bok',
    text: 'OK włącza i wyłącza dźwięk. Krótko: następna nuta, dłużej: płynny ruch.'
  },
  1: { title: 'Teraz strzałka w górę i w dół', text: 'Tak zmieniasz barwę albo głośność.' },
  3: {
    title: 'Zmień brzmienie',
    text: 'Wstecz przenosi zaznaczenie na przyciski. Wybierz „Brzmienia” i dowolną nazwę.'
  },
  4: { title: 'Stwórz własne', text: 'Wstecz, potem cztery kwadraty w rogu i rząd Kreator. Każda zmiana od razu gra.' },
  5: { title: 'Nagraj się', text: 'Wybierz „Nagraj” albo „Pętla” i graj dalej. Ten sam przycisk kończy.' }
};
export const TUTOR_STEPS = STEPS.length;

export function Tutor() {
  const app = useApp();
  const n = app.tutor;
  if (n === null || !app.started) return null;
  const s = { ...STEPS[n], ...(app.keys ? { ...KEYS[n], ghost: undefined } : {}) };
  const last = n === STEPS.length - 1;
  return (
    <>
      {s.ghost && !app.tutorDone && !app.open && (
        <div id="ghost" data-move={s.ghost} aria-hidden="true">
          <i />
          {s.ghost === 'two' && <i />}
        </div>
      )}
      <div id="tutor" role="status" className={app.tutorDone ? 'ok' : ''}>
        <div className="dots" aria-label={`Krok ${n + 1} z ${STEPS.length}`}>
          {STEPS.map((x, i) => (
            <i key={x.title} className={i <= n ? 'on' : ''} />
          ))}
        </div>
        <b>{app.tutorDone ? 'Świetnie!' : s.title}</b>
        <p>{s.text}</p>
        <div className="row">
          {!last && (
            <button type="button" className="btn mini" onClick={() => app.endTutor()}>
              Pomiń samouczek
            </button>
          )}
          <button type="button" className="btn mini on" onClick={() => app.nextTutor()}>
            {last ? 'Gotowe' : 'Dalej'}
          </button>
        </div>
      </div>
    </>
  );
}
