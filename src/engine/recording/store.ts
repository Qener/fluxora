import type { KeyValueStorage, MediaKind, Session } from '../types.ts';
import { migrateV1 } from './model.ts';

// Magazyn sesji: IndexedDB w prywatnej pamięci aplikacji (gesty i pliki nagrań).

const ask = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

export class SessionStore {
  /** false = system nie pozwala na trwały zapis. */
  kept = true;
  private mem = new Map<string, Blob>();
  private db: IDBDatabase | null = null;

  async open(storage: KeyValueStorage): Promise<Session[]> {
    try {
      const r = indexedDB.open('sonicflow', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('sessions', { keyPath: 'id' });
        r.result.createObjectStore('media');
      };
      this.db = await Promise.race([
        ask(r),
        new Promise<never>((_, no) => setTimeout(() => no(Error('timeout')), 4000))
      ]);
    } catch {
      this.db = null;
      this.kept = false;
    }
    let list: Session[] = [];
    if (this.db)
      try {
        list = await ask<Session[]>(this.tx('sessions').getAll());
      } catch {}
    const old = storage.get<Parameters<typeof migrateV1>[0][]>('sessions', []);
    if (old.length) {
      let ok = !!this.db;
      for (const r of old)
        try {
          if (list.some((s) => s.id === r.id)) continue;
          const s = migrateV1(r);
          list.push(s);
          ok = (await this.put(s)) && ok;
        } catch {
          ok = false;
        }
      if (ok) storage.set('sessions', []);
    }
    return list.sort((a, b) => b.created - a.created);
  }
  private tx(name: 'sessions' | 'media', mode: IDBTransactionMode = 'readonly') {
    if (!this.db) throw Error('brak bazy');
    return this.db.transaction(name, mode).objectStore(name);
  }
  async put(s: Session) {
    try {
      await ask(this.tx('sessions', 'readwrite').put(structuredClone(s)));
      return true;
    } catch {
      this.kept = false;
      return false;
    }
  }
  async putMedia(id: string, kind: MediaKind, blob: Blob) {
    const key = `${id}/${kind}`;
    this.mem.set(key, blob);
    try {
      await ask(this.tx('media', 'readwrite').put(blob, key));
      this.mem.delete(key);
      return true;
    } catch {
      return false;
    }
  }
  async media(id: string, kind: MediaKind): Promise<Blob | null> {
    const key = `${id}/${kind}`;
    const held = this.mem.get(key);
    if (held) return held;
    try {
      return (await ask<Blob | undefined>(this.tx('media').get(key))) || null;
    } catch {
      return null;
    }
  }
  async remove(id: string) {
    for (const k of ['wav', 'small', 'video']) {
      this.mem.delete(`${id}/${k}`);
      try {
        this.tx('media', 'readwrite').delete(`${id}/${k}`);
      } catch {}
    }
    try {
      this.tx('sessions', 'readwrite').delete(id);
    } catch {}
  }
}
