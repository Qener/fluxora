/**
 * Systemowa wielkość czcionki w Androidzie powiększa w przeglądarce sam tekst, a przyciski i kolumny zostają małe,
 * więc napisy wychodzą poza pola. Mierzymy to powiększenie i oddajemy je przez zmienną --k.
 * Do 5% zostaje. Większy tekst razem z większymi przyciskami daje ustawienie „Wielkość kontrolek”.
 */
export function fitText() {
  const el = document.createElement('span');
  el.className = 'probe';
  el.textContent = 'Podstawa Brzmienia';
  document.body.append(el);
  const real = el.getBoundingClientRect().width;
  el.remove();
  const c = document.createElement('canvas').getContext('2d');
  if (!c || !real) return;
  c.font = '50px sans-serif';
  const k = real / c.measureText('Podstawa Brzmienia').width;
  document.body.style.setProperty('--k', String(k > 1.05 && k < 4 ? Math.round((k / 1.05) * 100) / 100 : 1));
}
