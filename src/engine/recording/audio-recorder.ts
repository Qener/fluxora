import { bufferToWav, wavHeader } from './export.ts';
// Audio Recorder: zapisuje wyjście Effects Engine wprost z grafu audio, bez mikrofonu.
// Dwa formaty naraz: bezstratny PCM 16 bit (WAV) i skompresowany plik do wysłania.

export const PCM_WORKLET = `registerProcessor('pcm-tap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(4096);this.n=0;this.port.onmessage=()=>{this.port.postMessage({end:1,d:this.b.slice(0,this.n*2)});this.off=1}}
process(i){if(this.off)return false;const a=i[0],l=a[0],r=a[1]||l,N=l?l.length:128;for(let k=0;k<N;k++){this.b[this.n*2]=l?l[k]:0;this.b[this.n*2+1]=r?r[k]:0;if(++this.n===2048){this.port.postMessage({d:this.b.slice()});this.n=0}}return true}})`;

export class AudioRecorder {
  on = false;
  worklet = false;
  private ac!: AudioContext;
  private src!: AudioNode;
  private node: AudioWorkletNode | null = null;
  private tap!: MediaStreamAudioDestinationNode;
  private mr: MediaRecorder | null = null;
  private small: Promise<Blob | null> = Promise.resolve(null);
  private flushed?: () => void;
  private parts: Blob[] = [];
  private buf: Int16Array<ArrayBuffer>[] = [];
  private frames = 0;

  constructor() {
    this.on = false;
  }
  async prepare(ac: AudioContext) {
    // wcześniej, żeby start nagrania był natychmiastowy
    if (this.ac === ac) return;
    this.ac = ac;
    this.worklet = false;
    for (const u of [URL.createObjectURL(new Blob([PCM_WORKLET], { type: 'text/javascript' })), './pcm-worklet.js'])
      try {
        await ac.audioWorklet.addModule(u);
        this.worklet = true;
        break;
      } catch {
        /* następne źródło; w ostateczności WAV powstaje z pliku skompresowanego */
      }
  }
  start(source: AudioNode) {
    const ac = this.ac;
    this.on = true;
    this.src = source;
    this.parts = [];
    this.buf = [];
    this.frames = 0;
    if (this.worklet) {
      const n = (this.node = new AudioWorkletNode(ac, 'pcm-tap', {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        channelCount: 2,
        channelCountMode: 'explicit'
      }));
      n.port.onmessage = (e) => {
        if (this.node === n) this.push(e.data.d);
        if (e.data.end) this.flushed?.();
      };
      source.connect(n);
    }
    this.mr = null;
    const d = (this.tap = ac.createMediaStreamDestination());
    source.connect(d);
    for (const type of ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'])
      try {
        if (!MediaRecorder.isTypeSupported(type)) continue;
        const m = new MediaRecorder(d.stream, { mimeType: type, audioBitsPerSecond: 192000 }),
          parts: Blob[] = [];
        m.ondataavailable = (e) => e.data.size && parts.push(e.data);
        this.small = new Promise<Blob | null>((ok) => {
          m.onstop = () => ok(parts.length ? new Blob(parts, { type: type.split(';')[0] }) : null);
          m.onerror = () => ok(null);
        });
        m.start(1000);
        this.mr = m;
        break;
      } catch {
        /* następny format */
      }
  }
  push(f: Float32Array) {
    const o = new Int16Array(f.length);
    for (let i = 0; i < f.length; i++) o[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
    this.buf.push(o);
    this.frames += f.length / 2;
    if (this.buf.length >= 120) {
      this.parts.push(new Blob(this.buf));
      this.buf = [];
    }
  } // co ok. 5 s próbki schodzą z pamięci JS do Blob
  pause() {
    if (this.mr?.state === 'recording') this.mr.pause();
  } // PCM staje sam: kontekst audio jest zamrożony
  resume() {
    if (this.mr?.state === 'paused') this.mr.resume();
  }
  async stop() {
    if (!this.on) return {};
    this.on = false;
    if (this.worklet)
      await Promise.race([
        new Promise<void>((ok) => {
          this.flushed = ok;
          this.node!.port.postMessage(1);
        }),
        new Promise((ok) => setTimeout(ok, 160))
      ]);
    if (this.mr && this.mr.state !== 'inactive') this.mr.stop();
    const small = this.mr ? await this.small : null;
    const n = this.node;
    this.node = null;
    try {
      this.src.disconnect(this.tap);
      if (n) {
        this.src.disconnect(n);
        n.disconnect();
      }
    } catch {}
    let k = Math.min(
        1400,
        this.buf.reduce((s, b) => s + b.length, 0)
      ),
      q = k;
    for (let i = this.buf.length - 1; i >= 0 && q > 0; i--) {
      const b = this.buf[i];
      for (let j = b.length - 1; j >= 0 && q > 0; j--, q--) b[j] *= (k - q) / k;
    } // łagodne domknięcie pliku
    if (!this.frames) {
      let wav = null;
      if (small)
        try {
          wav = bufferToWav(await this.ac.decodeAudioData(await small.arrayBuffer()));
        } catch {}
      return { wav, small };
    }
    const data = new Blob([...this.parts, ...this.buf]);
    this.parts = this.buf = [];
    return { wav: new Blob([wavHeader(data.size, this.ac.sampleRate), data], { type: 'audio/wav' }), small };
  }
}
