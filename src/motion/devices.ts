import type { KeyValueStorage } from '../engine/types.ts';
import { Emitter } from '../engine/util.ts';
import type { Ble, BleEvents, BleStatus } from './ble.ts';
import { SIDES, type SideId } from './config.ts';
import { type Driver, driverById, driverFor, toHex } from './driver.ts';
import { FrameParser, type ImuSample, SampleClock, StreamStats } from './imu.ts';

// Menedżer urządzeń: skanowanie, połączenia, strony, ponowne łączenie i strumień każdego kontrolera osobno.

/** off = rozłączony przez użytkownika, wait = czeka, aż kontroler się odezwie, live = płyną dane. */
export type DeviceStatus = 'off' | 'wait' | 'connecting' | 'starting' | 'live' | 'asleep';

/** To, co aplikacja pamięta o kontrolerze między uruchomieniami. */
export interface SavedDevice {
  address: string;
  name: string;
  driver: string;
  alias: string;
  side: SideId | null;
  grip: number;
  bias?: [number, number, number];
  /** Łączyć samodzielnie. */
  wanted: boolean;
}
export class Device {
  saved: SavedDevice;
  readonly driver: Driver;
  status: DeviceStatus = 'off';
  rssi: number | null = null;
  battery: number | null = null;
  led: boolean | null = null;
  mtu: number | null = null;
  stats = new StreamStats();
  reason = '';
  parser: FrameParser;
  clock: SampleClock;
  skip = 0;
  /** Czas ostatniej zmiany stanu lub danych. */
  at = 0;
  tries = 0;
  drops = 0;
  last: ImuSample | null = null;

  constructor(s: SavedDevice, hz: number) {
    this.saved = s;
    this.driver = driverById(s.driver);
    this.parser = new FrameParser(this.driver.frame);
    this.clock = new SampleClock(hz);
  }
  get address() {
    return this.saved.address;
  }
  get name() {
    return this.saved.alias || this.saved.name;
  }
  get sim() {
    return this.saved.address.startsWith('sim:');
  }
}

const BACKOFF = [1, 2, 5, 10];
/** Tak długo bateria telefonu szuka zgubionego kontrolera, potem czeka na dotknięcie „Połącz”. */
const HUNT = 90;
const QUIET = 1.2;

export interface DeviceEvents {
  change: void;
  /** Strumień ruszył albo się skończył dla danej strony. */
  stream: { device: Device; side: SideId; on: boolean };
  samples: { device: Device; side: SideId; samples: ImuSample[] };
  lost: Device;
}

export class DeviceManager extends Emitter<DeviceEvents> {
  list: Device[] = [];
  /** Urządzenia widziane przy skanowaniu, których jeszcze nie dodano. */
  found = new Map<string, BleEvents['found']>();
  status: BleStatus = { supported: false, on: false, granted: false };
  scanning = false;
  error = '';
  rate: number;
  /** Surowy zapis powiadomień do diagnostyki, w formacie TrikiScope. */
  log: { device: Device; lines: string[]; from: number } | null = null;
  private ble: Ble;
  private sim: Ble;
  private store: KeyValueStorage;
  private clock: () => number;
  private scanFrom = -1;
  private huntFrom = -1;
  private asleep = false;

  constructor(ble: Ble, sim: Ble, store: KeyValueStorage, clock = () => performance.now() / 1000) {
    super();
    this.ble = ble;
    this.sim = sim;
    this.store = store;
    this.clock = clock;
    this.rate = store.get('motion.rate', 104);
    this.list = store.get<SavedDevice[]>('motion.devices', []).map((s) => new Device(s, this.rate));
    ble.listen((t, e) => this.heard(t, e));
    sim.listen((t, e) => this.heard(t, e));
  }
  private radio(d: { address: string }) {
    return d.address.startsWith('sim:') ? this.sim : this.ble;
  }
  private device(address: string) {
    return this.list.find((d) => d.address === address);
  }
  get linked() {
    return this.list.filter((d) => d.status === 'live' || d.status === 'starting');
  }
  bySide(side: SideId) {
    return this.list.find((d) => d.saved.side === side);
  }
  save() {
    this.store.set(
      'motion.devices',
      this.list.filter((d) => !d.sim).map((d) => d.saved)
    );
  }
  async refresh() {
    this.status = await this.ble.status().catch(() => ({ supported: false, on: false, granted: false }));
    this.emit('change');
    return this.status;
  }

  /** Prosi o zgody i włączenie Bluetooth. Zwraca, czy można działać. */
  async ensure() {
    this.error = '';
    this.status = await this.ble.prepare().catch(() => this.status);
    this.emit('change');
    return this.status.supported && this.status.on && this.status.granted;
  }

  // --- skanowanie ---
  async scan() {
    if (!(await this.ensure())) return;
    this.found.clear();
    this.scanFrom = this.clock();
    await this.seek(true, true);
  }
  async stopScan() {
    this.scanFrom = -1;
    await this.seek(false);
  }
  private async seek(on: boolean, quick = false) {
    if (on === this.scanning && !quick) return;
    this.scanning = on;
    this.emit('change');
    await this.ble.scan(on, quick).catch((e) => {
      this.scanning = false;
      this.error = e instanceof Error ? e.message : 'Nie udało się szukać';
      this.emit('change');
    });
  }

  // --- połączenia ---
  add(f: { address: string; name: string; rssi?: number }) {
    let d = this.device(f.address);
    if (!d) {
      const driver = driverFor(f.name);
      if (!driver && !f.address.startsWith('sim:')) return;
      const free = SIDES.find((s) => !this.list.some((x) => x.saved.side === s.id && x.status !== 'off'));
      d = new Device(
        {
          address: f.address,
          name: f.name,
          driver: driver?.id ?? 'triki',
          alias: '',
          side: free?.id ?? null,
          grip: 0,
          wanted: true
        },
        this.rate
      );
      // strona zapamiętana przez kontroler, którego teraz nie ma, przechodzi na nowy
      if (free) for (const x of this.list) if (x.saved.side === free.id) x.saved.side = null;
      this.list.push(d);
    }
    this.found.delete(f.address);
    if (f.rssi !== undefined) d.rssi = f.rssi;
    this.connect(d);
  }
  connect(d: Device) {
    if (d.status === 'live' || d.status === 'connecting' || d.status === 'starting') return;
    d.saved.wanted = true;
    if (!d.saved.side) {
      const free = SIDES.find((s) => !this.list.some((x) => x !== d && x.saved.side === s.id && x.status !== 'off'));
      if (free) this.assign(d, free.id);
    }
    d.tries = 0;
    d.reason = '';
    this.huntFrom = this.clock();
    this.save();
    this.open(d);
  }
  private open(d: Device) {
    this.set(d, 'connecting');
    void this.radio(d)
      .connect(d.address, d.driver)
      .catch((e) => this.lost(d, e instanceof Error ? e.message : 'błąd połączenia'));
  }
  disconnect(d: Device) {
    d.saved.wanted = false;
    this.save();
    this.finish(d, 'off');
    void this.close(d);
  }
  private async close(d: Device) {
    const r = this.radio(d);
    if (d.led && d.driver.led) await r.write(d.address, d.driver.led, [0]).catch(() => {});
    d.led = d.led === null ? null : false;
    await r.write(d.address, d.driver.write, d.driver.stop).catch(() => {});
    await r.disconnect(d.address).catch(() => {});
  }
  forget(d: Device) {
    if (d.status !== 'off') this.disconnect(d);
    this.list = this.list.filter((x) => x !== d);
    this.save();
    this.emit('change');
  }
  rename(d: Device, alias: string) {
    d.saved.alias = alias.trim().slice(0, 24);
    this.save();
    this.emit('change');
  }
  /** Przypisuje stronę. Jeśli jest zajęta, kontrolery zamieniają się miejscami. */
  assign(d: Device, side: SideId | null) {
    const was = d.saved.side;
    if (was === side) return;
    const other = side && this.bySide(side);
    if (was && d.status === 'live') this.emit('stream', { device: d, side: was, on: false });
    if (other) {
      if (other.status === 'live') this.emit('stream', { device: other, side: side!, on: false });
      other.saved.side = was;
    }
    d.saved.side = side;
    for (const x of [d, other])
      if (x && x.saved.side && x.status === 'live') this.emit('stream', { device: x, side: x.saved.side, on: true });
    this.save();
    this.emit('change');
  }
  async setRate(hz: number) {
    this.rate = hz;
    this.store.set('motion.rate', hz);
    for (const d of this.linked) this.begin(d);
    this.emit('change');
  }
  async setLed(d: Device, on: boolean) {
    if (!d.driver.led) return;
    await this.radio(d).write(d.address, d.driver.led, [on ? 1 : 0]);
    d.led = on;
    this.emit('change');
  }
  readRssi() {
    for (const d of this.linked)
      void this.radio(d)
        .rssi(d.address)
        .catch(() => {});
  }

  // --- tło ---
  /** Aplikacja schowana: kontrolery przestają nadawać, ale połączenie zostaje. */
  sleep(on: boolean) {
    if (this.asleep === on) return;
    this.asleep = on;
    if (on) {
      if (this.scanning) void this.seek(false);
      for (const d of this.linked) {
        d.stats.pause();
        void this.radio(d)
          .write(d.address, d.driver.write, d.driver.stop)
          .catch(() => {});
      }
    } else {
      this.huntFrom = this.clock();
      for (const d of this.linked) this.begin(d);
    }
  }
  /** Łączy zapamiętane kontrolery, jeśli zgody już są. O nic nie pyta. */
  async resume() {
    const s = await this.refresh();
    if (!s.supported || !s.on || !s.granted) return;
    this.huntFrom = this.clock();
    for (const d of this.list) if (d.saved.wanted && d.status === 'off') this.set(d, 'wait');
  }

  // --- zdarzenia radia ---
  private set(d: Device, s: DeviceStatus) {
    if (d.status === s) return;
    d.status = s;
    d.at = this.clock();
    this.emit('change');
  }
  private heard<K extends keyof BleEvents>(type: K, e: BleEvents[K]) {
    const h: { [T in keyof BleEvents]: (x: BleEvents[T]) => void } = {
      found: (x) => {
        const d = this.device(x.address);
        if (d) {
          d.rssi = x.rssi;
          if ((d.status === 'wait' || d.status === 'asleep') && d.saved.wanted) this.open(d);
        } else if (this.scanFrom >= 0 && driverFor(x.name)) {
          this.found.set(x.address, x);
          this.emit('change');
        }
      },
      state: (x) => {
        const d = this.device(x.address);
        if (!d) return;
        if (x.state === 'lost') return this.lost(d, x.reason ?? '');
        if (!d.saved.wanted) return void this.close(d);
        if (x.battery !== undefined) d.battery = x.battery;
        if (x.led !== undefined) d.led = x.led;
        if (x.mtu !== undefined) d.mtu = x.mtu;
        this.begin(d);
      },
      data: (x) => this.data(x),
      battery: (x) => {
        const d = this.device(x.address);
        if (d) d.battery = x.level;
        this.emit('change');
      },
      rssi: (x) => {
        const d = this.device(x.address);
        if (d) d.rssi = x.rssi;
        this.emit('change');
      },
      adapter: (x) => {
        this.status = { ...this.status, on: x.on };
        this.error = x.error ?? '';
        this.scanning = false;
        if (!x.on) for (const d of this.list) if (!d.sim && d.status !== 'off') this.finish(d, 'wait');
        this.emit('change');
      }
    };
    h[type](e);
  }
  /** Wysyła komendę startu i przygotowuje czysty parser. */
  private begin(d: Device) {
    if (d.status === 'live' && d.saved.side) this.emit('stream', { device: d, side: d.saved.side, on: false });
    d.parser.reset();
    d.clock = new SampleClock(this.rate);
    d.stats.pause();
    d.skip = d.driver.discard;
    d.status = 'starting';
    d.at = this.clock();
    this.emit('change');
    if (this.asleep) return;
    void this.radio(d)
      .write(d.address, d.driver.write, d.driver.start(this.rate))
      .catch(() => {});
  }
  private data(x: BleEvents['data']) {
    const d = this.device(x.address);
    if (!d || (d.status !== 'live' && d.status !== 'starting') || this.asleep) return;
    const out: ImuSample[] = [];
    for (const { t, bytes } of x.packets) {
      if (this.log?.device === d && this.log.lines.length < 60000)
        this.log.lines.push(JSON.stringify({ t: Math.round((this.log.from + t) * 1e6) / 1e6, data: toHex(bytes) }));
      const frames = d.parser.push(bytes);
      const at = d.clock.stamp(t, frames.length);
      d.stats.add(t, frames.length, x.delay);
      frames.forEach((f, i) => {
        if (d.skip > 0) d.skip--;
        else out.push(d.driver.decode(f, at[i]));
      });
    }
    if (!out.length) return;
    d.at = this.clock();
    d.last = out[out.length - 1];
    if (d.status !== 'live') {
      d.status = 'live';
      d.tries = 0;
      if (d.saved.side) this.emit('stream', { device: d, side: d.saved.side, on: true });
      // komplet kontrolerów: skanowanie tylko zabierałoby radiu czas
      if (this.scanFrom >= 0 && this.linked.length >= SIDES.length) void this.stopScan();
      this.emit('change');
    }
    if (d.saved.side) this.emit('samples', { device: d, side: d.saved.side, samples: out });
  }
  private finish(d: Device, s: DeviceStatus) {
    const live = d.status === 'live';
    this.set(d, s);
    d.stats.pause();
    if (live && d.saved.side) this.emit('stream', { device: d, side: d.saved.side, on: false });
  }
  private lost(d: Device, reason: string) {
    if (d.status === 'off') return;
    const was = d.status;
    if (was === 'live' || was === 'starting') {
      d.drops++;
      this.huntFrom = this.clock();
    }
    d.reason = reason;
    d.tries++;
    this.finish(d, d.saved.wanted && !d.sim ? 'wait' : 'off');
    if (was === 'live') this.emit('lost', d);
  }

  /** Raz na ćwierć sekundy: koniec skanowania, brak danych i szukanie zgubionych kontrolerów. */
  tick() {
    const now = this.clock();
    if (this.asleep) return;
    if (this.scanFrom >= 0 && now - this.scanFrom > 20) void this.stopScan();
    for (const d of this.linked) {
      const idle = now - d.at;
      if (d.status === 'live' && idle > QUIET) {
        // cisza: najpierw jeszcze raz start, potem nowe połączenie
        d.stats.gaps++;
        d.tries = 1;
        this.begin(d);
      } else if (d.status === 'starting' && idle > 2.5) {
        if (d.tries++ < 2) this.begin(d);
        else {
          void this.radio(d)
            .disconnect(d.address)
            .catch(() => {});
          this.lost(d, 'brak danych');
        }
      }
    }
    for (const d of this.list) if (d.status === 'connecting' && now - d.at > 35) this.lost(d, 'brak odpowiedzi');
    const missing = this.list.filter((d) => d.status === 'wait');
    if (missing.length && this.huntFrom >= 0 && now - this.huntFrom > HUNT) {
      for (const d of missing) this.set(d, 'asleep');
      if (this.scanFrom < 0) void this.seek(false);
    } else if (missing.length && this.status.on && this.status.granted) {
      const due = missing.some((d) => now - d.at > BACKOFF[Math.min(Math.max(0, d.tries - 1), 3)]);
      if (!this.scanning && due) void this.seek(true);
    } else if (this.scanning && this.scanFrom < 0) void this.seek(false);
  }

  // --- zapis surowych danych ---
  startLog(d: Device) {
    const head = {
      format: 'trikiscope-raw',
      version: 1,
      created: new Date().toISOString(),
      start_command: toHex(d.driver.start(this.rate)),
      device_name: d.saved.name
    };
    this.log = { device: d, lines: [JSON.stringify(head)], from: Date.now() / 1000 - this.clock() };
    this.emit('change');
  }
  stopLog(): string | null {
    const l = this.log;
    this.log = null;
    this.emit('change');
    return l && l.lines.length > 1 ? l.lines.join('\n') + '\n' : null;
  }
}
