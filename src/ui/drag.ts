import { clamp } from '../engine/util.ts';

// Suwak na całą szerokość wiersza. Liczy się przesunięcie, a nie miejsce dotknięcia, więc przewijanie listy
// i przypadkowe dotknięcie niczego nie zmieniają.

/** Tyle pikseli w bok odróżnia suwak od dotknięcia i przewijania. */
const SLOP = 6;

/** Nowa wartość po przesunięciu o `dx` w wierszu o szerokości `width`. */
export const slideTo = (from: number, dx: number, width: number, min: number, max: number) =>
  clamp(from + (dx / width) * (max - min), min, max);

/** React śledzi pole po właściwości `value`, dlatego trzeba użyć pierwotnego settera. */
export function setRange(e: HTMLInputElement, v: number) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, String(Math.round(v)));
  e.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Obsługuje wszystkie wiersze `.sl` i `.macro` w dokumencie. */
export function slideRows(doc: Document) {
  let now: { id: number; row: HTMLElement; input: HTMLInputElement; x: number; from: number; on: boolean } | null =
    null;
  doc.addEventListener('pointerdown', (e) => {
    const row = (e.target as Element).closest?.<HTMLElement>('.sl,.macro');
    const input = row?.querySelector<HTMLInputElement>('input[type=range]');
    if (now || !row || !input || input.disabled || e.button) return;
    now = { id: e.pointerId, row, input, x: e.clientX, from: Number(input.value), on: false };
  });
  doc.addEventListener('pointermove', (e) => {
    if (!now || e.pointerId !== now.id) return;
    const dx = e.clientX - now.x;
    if (!now.on) {
      if (Math.abs(dx) < SLOP) return;
      now.on = true;
      now.x += Math.sign(dx) * SLOP;
      now.row.setPointerCapture(e.pointerId);
      now.row.classList.add('sliding');
    }
    const { input, from, x, row } = now;
    setRange(input, slideTo(from, e.clientX - x, row.clientWidth, Number(input.min), Number(input.max)));
  });
  const end = (e: PointerEvent) => {
    if (!now || e.pointerId !== now.id) return;
    const { row, input, on } = now;
    now = null;
    row.classList.remove('sliding');
    // Studio zapisuje zmianę dopiero po puszczeniu suwaka
    if (on) input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: -1 }));
  };
  doc.addEventListener('pointerup', end);
  doc.addEventListener('pointercancel', end);
}
