import type { Driver } from './driver.ts';

// Umowa między menedżerem urządzeń a radiem. Na telefonie spełnia ją moduł natywny (platform/native.ts),
// w testach i podglądzie symulator. Menedżer nie wie, skąd naprawdę płyną dane.

export interface BleStatus {
  /** Czy telefon w ogóle ma Bluetooth LE i aplikacja umie go użyć. */
  supported: boolean;
  on: boolean;
  granted: boolean;
}
export interface BleEvents {
  found: { address: string; name: string; rssi: number };
  /** ready = połączony i gotowy na komendę startu, lost = rozłączony albo nie udało się połączyć. */
  state: { address: string; state: 'ready' | 'lost'; reason?: string; battery?: number; led?: boolean; mtu?: number };
  /** Powiadomienia w kolejności przyjścia: czas w sekundach i bajty. delay = ms od odebrania do przekazania. */
  data: { address: string; packets: { t: number; bytes: ArrayLike<number> }[]; delay?: number };
  battery: { address: string; level: number };
  rssi: { address: string; rssi: number };
  /** Włączenie albo wyłączenie Bluetooth, także błąd skanowania. */
  adapter: { on: boolean; error?: string };
}
export type BleHandler = <K extends keyof BleEvents>(type: K, e: BleEvents[K]) => void;

export interface Ble {
  listen(h: BleHandler): void;
  status(): Promise<BleStatus>;
  /** Pyta o zgody i włączenie Bluetooth. */
  prepare(): Promise<BleStatus>;
  scan(on: boolean, quick?: boolean): Promise<void>;
  connect(address: string, d: Driver): Promise<void>;
  disconnect(address: string): Promise<void>;
  write(address: string, characteristic: string, bytes: number[]): Promise<void>;
  rssi(address: string): Promise<void>;
}
