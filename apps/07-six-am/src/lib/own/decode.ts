// A chosen file → two channels of 44.1 kHz float PCM, in memory for the split only. MP3 and WAV go
// through the browser's own decoder; AIFF (which Chrome's decoder doesn't read) is read here.
const RATE = 44100;

export class DecodeError extends Error {}

export async function decodeAudioFile(bytes: ArrayBuffer): Promise<{ ch: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]; rate: number; via: "browser" | "aiff" }> {
  if (isAiff(bytes)) {
    const a = parseAiff(bytes);
    const ch = a.rate === RATE ? a.ch : await resample(a.ch, a.rate);
    return { ch: stereo(ch), rate: RATE, via: "aiff" };
  }
  try {
    const buf = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes.slice(0));
    const ch = Array.from({ length: buf.numberOfChannels }, (_, c) => new Float32Array(buf.getChannelData(c)));
    return { ch: stereo(ch), rate: RATE, via: "browser" };
  } catch {
    throw new DecodeError("This file couldn't be read. Six AM takes MP3, WAV and AIFF.");
  }
}

function stereo(ch: Float32Array<ArrayBuffer>[]): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  if (!ch.length) throw new DecodeError("This file has no audio.");
  return [ch[0], ch[1] ?? new Float32Array(ch[0])];
}

async function resample(ch: Float32Array<ArrayBuffer>[], rate: number): Promise<Float32Array<ArrayBuffer>[]> {
  const n = ch[0].length;
  const off = new OfflineAudioContext(ch.length, Math.ceil((n * RATE) / rate), RATE);
  const b = off.createBuffer(ch.length, n, rate);
  ch.forEach((c, i) => b.copyToChannel(c, i));
  const src = off.createBufferSource();
  src.buffer = b;
  src.connect(off.destination);
  src.start();
  const out = await off.startRendering();
  return ch.map((_, i) => new Float32Array(out.getChannelData(i)));
}

const tag = (v: DataView, at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));

export function isAiff(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 12) return false;
  const v = new DataView(bytes);
  return tag(v, 0) === "FORM" && (tag(v, 8) === "AIFF" || tag(v, 8) === "AIFC");
}

/** 80-bit IEEE extended (AIFF's sample rate). */
function extended(v: DataView, at: number): number {
  const exp = v.getUint16(at) & 0x7fff, sign = v.getUint16(at) & 0x8000 ? -1 : 1;
  const hi = v.getUint32(at + 2), lo = v.getUint32(at + 6);
  if (!exp && !hi && !lo) return 0;
  return sign * (hi * 2 ** (exp - 16383 - 31) + lo * 2 ** (exp - 16383 - 63));
}

/** AIFF / AIFC (uncompressed: big-endian ints, "sowt" little-endian, "fl32" float) → float channels. */
export function parseAiff(bytes: ArrayBuffer): { ch: Float32Array<ArrayBuffer>[]; rate: number } {
  const v = new DataView(bytes);
  const aifc = tag(v, 8) === "AIFC";
  let channels = 0, frames = 0, bits = 0, rate = 0, comp = "NONE", data = -1;
  for (let at = 12; at + 8 <= bytes.byteLength;) {
    const id = tag(v, at), size = v.getUint32(at + 4), body = at + 8;
    if (id === "COMM") {
      channels = v.getInt16(body); frames = v.getUint32(body + 2); bits = v.getInt16(body + 6); rate = extended(v, body + 8);
      if (aifc && size >= 22) comp = tag(v, body + 18);
    } else if (id === "SSND") data = body + 8 + v.getUint32(body);
    at = body + size + (size & 1);
  }
  if (!channels || !rate || data < 0) throw new DecodeError("This AIFF file couldn't be read.");
  const le = comp === "sowt", float = comp === "fl32" || comp === "FL32";
  if (!["NONE", "twos", "sowt", "fl32", "FL32"].includes(comp)) throw new DecodeError(`This AIFF file is compressed (${comp.trim()}); export it uncompressed or as WAV.`);
  const bps = float ? 4 : Math.ceil(bits / 8);
  frames = Math.min(frames, Math.floor((bytes.byteLength - data) / (bps * channels)));
  const ch = Array.from({ length: channels }, () => new Float32Array(frames));
  const scale = 2 ** (bps * 8 - 1);
  for (let i = 0, p = data; i < frames; i++) {
    for (let c = 0; c < channels; c++, p += bps) {
      let x: number;
      if (float) x = v.getFloat32(p, le);
      else if (bps === 1) x = v.getInt8(p);
      else if (bps === 2) x = v.getInt16(p, le);
      else if (bps === 3) { const b0 = v.getUint8(p), b1 = v.getUint8(p + 1), b2 = v.getUint8(p + 2); const u = le ? (b2 << 16) | (b1 << 8) | b0 : (b0 << 16) | (b1 << 8) | b2; x = u & 0x800000 ? u - 0x1000000 : u; }
      else x = v.getInt32(p, le);
      ch[c][i] = float ? x : x / scale;
    }
  }
  return { ch, rate };
}
