import type { KeyValueStorage } from '../engine/types.ts';

/** Ulubione i ostatnio używane brzmienia. Klucz: „s:id” = zestaw, „i:id” = instrument. */
export class Shelf {
  favs: string[];
  recent: string[];
  private store: KeyValueStorage;

  constructor(store: KeyValueStorage) {
    this.store = store;
    const list = (k: string) => {
      const v = store.get<unknown>(k, []);
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    };
    this.favs = list('favs');
    this.recent = list('recent');
  }
  has(key: string) {
    return this.favs.includes(key);
  }
  toggle(key: string) {
    this.favs = this.has(key) ? this.favs.filter((k) => k !== key) : [key, ...this.favs];
    this.store.set('favs', this.favs);
  }
  used(key: string) {
    if (this.recent[0] === key) return;
    this.recent = [key, ...this.recent.filter((k) => k !== key)].slice(0, 20);
    this.store.set('recent', this.recent);
  }
  forget(key: string) {
    this.favs = this.favs.filter((k) => k !== key);
    this.recent = this.recent.filter((k) => k !== key);
    this.store.set('favs', this.favs);
    this.store.set('recent', this.recent);
  }
}
