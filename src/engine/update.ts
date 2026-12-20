import type { KeyValueStorage } from './types.ts';
import { Emitter } from './util.ts';

// Sprawdzanie nowej wersji w wydaniach na GitHubie. Czysta logika: pobieranie i instalację robi platforma.

export const REPO = 'Qener/fluxora';
const API = `https://api.github.com/repos/${REPO}/releases?per_page=15`;
/** Raz na dobę wystarczy, a limit zapytań do GitHuba bez logowania to 60 na godzinę. */
const DAY = 864e5;

export interface Release {
  /** Numer kompilacji, ten sam co versionCode w Androidzie. */
  code: number;
  version: string;
  beta: boolean;
  url: string;
  size: number;
  sha256: string;
  notes: string;
  page: string;
}
interface Asset {
  name: string;
  browser_download_url: string;
  size: number;
  digest?: string | null;
}
interface GitRelease {
  tag_name: string;
  name: string;
  body?: string;
  prerelease: boolean;
  draft: boolean;
  html_url: string;
  assets: Asset[];
}
/** Wydania z listy GitHuba, które da się zainstalować. Uszkodzone wpisy odpadają. */
export function parse(list: unknown): Release[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((r: GitRelease) => {
    const m = /^(?:test|beta)-(\d+)$/.exec(r?.tag_name ?? '');
    const a = r?.assets?.find?.((x) => /^FLUXORA-[\d.]+\.apk$/.test(x?.name));
    if (!m || !a || r.draft) return [];
    const version = /FLUXORA-([\d.]+)\.apk/.exec(a.name)![1].split('.').slice(0, 3).join('.');
    return [
      {
        code: Number(m[1]),
        version,
        beta: !!r.prerelease,
        url: a.browser_download_url,
        size: a.size,
        sha256: a.digest?.startsWith('sha256:') ? a.digest.slice(7) : '',
        notes: notes(r.body ?? ''),
        page: r.html_url
      }
    ];
  });
}
/** Lista zmian z opisu wydania: same punkty, bez nagłówków i linków. */
function notes(body: string) {
  return body
    .split('\n')
    .filter((l) => /^\s*[-*] /.test(l))
    .map((l) => l.replace(/^\s*[-*] /, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'))
    .slice(0, 8)
    .join('\n');
}
/** Najnowsze wydanie nowsze od bieżącego. Wersje próbne tylko na życzenie. */
export const newest = (list: Release[], code: number, beta: boolean) =>
  list.filter((r) => r.code > code && (beta || !r.beta)).sort((a, b) => b.code - a.code)[0] ?? null;

export type UpdateState = 'idle' | 'checking' | 'none' | 'found' | 'downloading' | 'ready' | 'error';
export class Updates extends Emitter<{ change: void }> {
  state: UpdateState = 'idle';
  found: Release | null = null;
  progress = 0;
  error = '';
  code: number;
  auto: boolean;
  beta: boolean;
  private store: KeyValueStorage;
  private fetcher: typeof fetch;

  constructor(store: KeyValueStorage, code: number, beta: boolean, fetcher: typeof fetch = (...a) => fetch(...a)) {
    super();
    this.store = store;
    this.code = code;
    this.fetcher = fetcher;
    const o = store.get<{ auto?: boolean; beta?: boolean }>('updates', {});
    this.auto = o.auto !== false;
    this.beta = o.beta ?? beta;
  }
  set(o: { auto?: boolean; beta?: boolean }) {
    Object.assign(this, o);
    this.store.set('updates', { auto: this.auto, beta: this.beta });
    if (o.beta !== undefined && this.state !== 'downloading') {
      this.found = null;
      this.state = 'idle';
    }
    this.emit('change');
  }
  private to(s: UpdateState, error = '') {
    this.state = s;
    this.error = error;
    this.emit('change');
  }
  /** Przy starcie: najwyżej raz na dobę i tylko, gdy użytkownik tego nie wyłączył. */
  async quiet(now = Date.now()) {
    if (!this.auto || !this.code || now - this.store.get('updates.at', 0) < DAY) return null;
    return this.check(now);
  }
  async check(now = Date.now()) {
    this.to('checking');
    try {
      const r = await this.fetcher(API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw Error(r.status === 403 ? 'GitHub chwilowo odmawia. Spróbuj za godzinę' : 'Błąd ' + r.status);
      this.store.set('updates.at', now);
      this.found = newest(parse(await r.json()), this.code, this.beta);
      this.to(this.found ? 'found' : 'none');
    } catch (e) {
      this.to('error', e instanceof TypeError ? 'Brak połączenia z internetem' : (e as Error).message);
    }
    return this.found;
  }
  downloading(p: number) {
    this.progress = p;
    this.to('downloading');
  }
  done(ok: boolean, error = '') {
    this.to(ok ? 'ready' : 'error', error);
  }
}
