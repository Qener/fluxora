// Formaty plików: WAV i ZIP bez kompresji. Czyste funkcje bez zależności.

export function wavHeader(bytes: number, sr: number, ch = 2) {
  const b = new ArrayBuffer(44),
    v = new DataView(b),
    s = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF');
  v.setUint32(4, 36 + bytes, true);
  s(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, ch, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * ch * 2, true);
  v.setUint16(32, ch * 2, true);
  v.setUint16(34, 16, true);
  s(36, 'data');
  v.setUint32(40, bytes, true);
  return b;
}
export function bufferToWav(ab: AudioBuffer) {
  const l = ab.getChannelData(0),
    r = ab.getChannelData(ab.numberOfChannels > 1 ? 1 : 0),
    o = new Int16Array(l.length * 2),
    c = (x: number) => Math.max(-1, Math.min(1, x)) * 32767;
  for (let i = 0; i < l.length; i++) {
    o[2 * i] = c(l[i]);
    o[2 * i + 1] = c(r[i]);
  }
  return new Blob([wavHeader(o.byteLength, ab.sampleRate), o], { type: 'audio/wav' });
}
const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
export function crc32(u: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export async function zip(files: { name: string; blob: Blob }[]) {
  // [{name, blob}]
  const out = [],
    dir = [];
  let pos = 0,
    dl = 0;
  const d = new Date(),
    dt = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    dd = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const u = new Uint8Array(await f.blob.arrayBuffer()),
      n = new TextEncoder().encode(f.name),
      crc = crc32(u),
      head = (c: number) => {
        const b = new DataView(new ArrayBuffer(c ? 46 : 30));
        b.setUint32(0, c ? 0x02014b50 : 0x04034b50, true);
        const o = c ? 6 : 4;
        if (c) b.setUint16(4, 20, true);
        b.setUint16(o, 20, true);
        b.setUint16(o + 2, 0x800, true);
        b.setUint16(o + 6, dt, true);
        b.setUint16(o + 8, dd, true);
        b.setUint32(o + 10, crc, true);
        b.setUint32(o + 14, u.length, true);
        b.setUint32(o + 18, u.length, true);
        b.setUint16(o + 22, n.length, true);
        if (c) b.setUint32(42, pos, true);
        return b.buffer;
      };
    out.push(head(0), n, u);
    dir.push(head(1), n);
    pos += 30 + n.length + u.length;
    dl += 46 + n.length;
  }
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, dl, true);
  e.setUint32(16, pos, true);
  return new Blob([...out, ...dir, e.buffer], { type: 'application/zip' });
}
