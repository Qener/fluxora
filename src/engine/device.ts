import type { KeyValueStorage } from './types.ts';

// Dobór mocy do telefonu. Liczba rdzeni nic nie mówi o szybkości, więc o poziomie decyduje krótki pomiar silnika,
// a potem to, co naprawdę dzieje się podczas gry: zacięcia dźwięku, wolne klatki i nagłe zamknięcia.

/** 0 = najsłabszy telefon, 3 = najmocniejszy. */
export type Tier = 0 | 1 | 2 | 3;
interface Memo {
  audio: Tier;
  visual: Tier;
  /** Poziom z pomiaru: wyżej aplikacja nie wraca. */
  top: Tier;
  bench: number;
  /** Uruchomienia z rzędu bez zacięć. */
  clean: number;
  crashes: number;
  /** Telefon już kiedyś nie nadążył: poziom rośnie tylko powoli. */
  hurt: boolean;
  /** Nawet najlżejszy zwykły obraz był za ciężki: zostaje wersja bez fal i cząsteczek. */
  nano: boolean;
}
const FRESH: Memo = { audio: 1, visual: 1, top: 1, bench: 0, clean: 0, crashes: 0, hurt: false, nano: false };
const low = (t: number): Tier => Math.max(0, Math.min(3, t)) as Tier;

/** Ile rdzenia zajmuje wzorcowy akord (0,2 = jedna piąta) → poziom. */
export const tierOf = (load: number): Tier => (load < 0.17 ? 3 : load < 0.28 ? 2 : load < 0.65 ? 1 : 0);

export class Device {
  private store: KeyValueStorage;
  private m: Memo;
  /** Poprzednie uruchomienie skończyło się nagle, na widoku. */
  readonly crashed: boolean;
  onChange?: () => void;

  constructor(store: KeyValueStorage) {
    this.store = store;
    this.m = { ...FRESH, ...store.get<Partial<Memo>>('device', {}) };
    this.crashed = store.get('alive', false);
    if (this.crashed) this.crash();
    else if (this.m.bench && ++this.m.clean >= 3) {
      // trzy spokojne uruchomienia: ostrożnie poziom wyżej
      this.m.clean = 0;
      this.m.audio = low(Math.min(this.m.top, this.m.audio + 1));
      if (this.m.nano && this.m.visual === 0) this.m.nano = false;
      else this.m.visual = low(Math.min(this.m.top, this.m.visual + 1));
    }
    this.save();
  }
  get audio() {
    return this.m.audio;
  }
  get visual() {
    return this.m.visual;
  }
  /** Najlżejszy obraz z możliwych. */
  get nano() {
    return this.m.nano;
  }
  get measured() {
    return this.m.bench > 0;
  }
  get info() {
    return { ...this.m };
  }
  private save() {
    this.store.set('device', this.m);
  }
  /** Szacunek na pierwsze minuty. Nie zapisuje się jako pomiar. */
  guess(load: number) {
    if (this.m.bench || this.m.hurt) return;
    this.m.audio = this.m.visual = this.m.top = tierOf(load);
    this.save();
  }
  /** Wynik pomiaru. Liczy się najlepszy ze wszystkich uruchomień, bo tło systemu potrafi go tylko pogorszyć. */
  bench(load: number) {
    if (!(load > 0 && load < 100)) return;
    const m = this.m;
    m.bench = Math.round(Math.min(m.bench || load, load) * 1000) / 1000;
    m.top = tierOf(m.bench);
    m.audio = m.hurt ? low(Math.min(m.audio, m.top)) : m.top;
    m.visual = m.hurt ? low(Math.min(m.visual, m.top)) : m.top;
    this.save();
    this.onChange?.();
  }
  /** Dźwięk się zacina: lżejszy dźwięk, a obraz ustępuje mu miejsca. */
  slowAudio() {
    this.drop(1, this.m.visual > 0 ? 1 : 0);
  }
  slowVisual() {
    if (this.m.visual === 0) this.m.nano = true;
    this.drop(0, 1);
  }
  private drop(a: number, v: number) {
    this.m.hurt = true;
    this.m.clean = 0;
    this.m.audio = low(this.m.audio - a);
    this.m.visual = low(this.m.visual - v);
    this.save();
    this.onChange?.();
  }
  /** Po nagłym zamknięciu następny start jest lżejszy o poziom, a po powtórnym najlżejszy. */
  crash() {
    this.m.crashes++;
    const d = this.m.crashes > 1 ? 3 : 1;
    this.m.clean = 0;
    this.m.audio = low(this.m.audio - d);
    this.m.visual = low(this.m.visual - d);
    this.m.hurt = true;
    this.save();
  }
  /** Znacznik „działam na widoku”. Jeśli zostanie do następnego startu, aplikacja padła. */
  alive(on: boolean) {
    this.store.set('alive', on);
  }
}

/** Wykrywa zacięcia: zegar dźwięku zostaje w tyle za zegarem telefonu. */
export class GlitchWatch {
  private a = 0;
  private p = 0;
  private events = 0;
  private bad = 0;
  total = 0;

  reset() {
    this.p = 0;
    this.bad = 0;
  }
  /** Wołane często. Zwraca true, gdy zacięcia się powtarzają. */
  check(audio: number, real: number, underruns?: number): boolean {
    if (!this.p || real - this.p > 4 || audio < this.a) {
      this.a = audio;
      this.p = real;
      this.events = underruns ?? 0;
      return false;
    }
    if (real - this.p < 1.5) return false;
    const lag = real - this.p - (audio - this.a);
    const hits = (underruns ?? 0) - this.events;
    this.a = audio;
    this.p = real;
    this.events = underruns ?? 0;
    const now = lag > 0.07 || hits > 2;
    if (now) this.total++;
    this.bad = now ? this.bad + 1 : Math.max(0, this.bad - 0.34);
    if (this.bad < 2) return false;
    this.bad = 0;
    return true;
  }
}
