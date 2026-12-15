import type { VisualEngine } from '../visual.ts';
// Visual Recorder: film z samego płótna (bez interfejsu) zsynchronizowany z wewnętrznym dźwiękiem.

const TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4'
];

export class VisualRecorder {
  on = false;
  private v: VisualEngine;
  private tap!: MediaStreamAudioDestinationNode;
  private src!: AudioNode;
  private stream?: MediaStream;
  private mr!: MediaRecorder;
  private done: Promise<Blob | null> = Promise.resolve(null);

  constructor(visual: VisualEngine) {
    this.v = visual;
    this.on = false;
  }
  get supported() {
    try {
      return !!this.v.cv.captureStream && TYPES.some((t) => MediaRecorder.isTypeSupported(t));
    } catch {
      return false;
    }
  }
  start(ac: AudioContext, source: AudioNode, fps = 30) {
    const d = (this.tap = ac.createMediaStreamDestination());
    this.src = source;
    source.connect(d);
    this.v.locked = true;
    const cv = this.v.cv.captureStream(fps),
      st = new MediaStream([...cv.getVideoTracks(), ...d.stream.getAudioTracks()]);
    this.stream = cv;
    for (const type of TYPES)
      try {
        if (!MediaRecorder.isTypeSupported(type)) continue;
        const m = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 192000 }),
          parts: Blob[] = [];
        m.ondataavailable = (e) => e.data.size && parts.push(e.data);
        this.done = new Promise((ok) => {
          m.onstop = () => ok(parts.length ? new Blob(parts, { type: type.split(';')[0] }) : null);
          m.onerror = () => ok(null);
        });
        m.start(1000);
        this.mr = m;
        this.on = true;
        return true;
      } catch {
        /* następny format */
      }
    this.clean();
    return false;
  }
  pause() {
    if (this.mr?.state === 'recording') this.mr.pause();
  }
  resume() {
    if (this.mr?.state === 'paused') this.mr.resume();
  }
  clean() {
    this.on = false;
    this.v.locked = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    try {
      this.src.disconnect(this.tap);
    } catch {}
  }
  async stop() {
    if (!this.on) return null;
    this.on = false;
    if (this.mr.state !== 'inactive') this.mr.stop();
    const b = await this.done;
    this.clean();
    return b;
  }
}
