// MDX23C DrumSep host-side signal chain (Phase 8 WebGPU gate, L304). The ONNX export has the
// STFT cut out, so this file does what TFC_TDF_net's STFT class and audio-separator's MDXC demix
// do in torch: n_fft 2048, hop 512, periodic Hann, center=True with reflect padding, top bin
// dropped (1024 bins), 256 frames per 130 560-sample chunk; chunks every CHUNK/overlap samples,
// summed and divided by the overlap (no window), as in audio-separator 0.49.1.
// Reference implementation: apps/07-six-am/evals/drum-split/drumsep_reference.py.

export const N_FFT = 2048;
export const HOP = 512;
export const DIM_F = 1024;
export const DIM_T = 256;
export const CHUNK = HOP * (DIM_T - 1); // 130 560 samples, 2.96 s at 44.1 kHz
export const DRUM_PARTS = ["kick", "snare", "toms", "hh", "ride", "crash"] as const;
const BINS = N_FFT / 2 + 1;
const PAD = N_FFT / 2;

// --- radix-2 complex FFT, size N_FFT, in place on Float64Arrays ---------------------------------
const LOG2 = Math.log2(N_FFT);
const REV = new Uint32Array(N_FFT);
for (let i = 0; i < N_FFT; i++) {
  let r = 0;
  for (let b = 0; b < LOG2; b++) r |= ((i >> b) & 1) << (LOG2 - 1 - b);
  REV[i] = r;
}
const COS = new Float64Array(N_FFT / 2);
const SIN = new Float64Array(N_FFT / 2);
for (let i = 0; i < N_FFT / 2; i++) { COS[i] = Math.cos((2 * Math.PI * i) / N_FFT); SIN[i] = Math.sin((2 * Math.PI * i) / N_FFT); }

/** Forward (sign -1) or unscaled inverse (sign +1) FFT of (re, im), in place. */
function fft(re: Float64Array, im: Float64Array, sign: 1 | -1) {
  for (let i = 0; i < N_FFT; i++) {
    const j = REV[i];
    if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let size = 2; size <= N_FFT; size <<= 1) {
    const half = size >> 1;
    const step = N_FFT / size;
    for (let s = 0; s < N_FFT; s += size) {
      for (let k = 0, w = 0; k < half; k++, w += step) {
        const c = COS[w];
        const sn = sign * SIN[w];
        const a = s + k;
        const b = a + half;
        const tr = re[b] * c - im[b] * sn;
        const ti = re[b] * sn + im[b] * c;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
}

export const WINDOW = new Float64Array(N_FFT);
for (let i = 0; i < N_FFT; i++) WINDOW[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N_FFT); // periodic Hann

// 1 / (sum of squared windows) over the trimmed iSTFT output, as torch.istft normalises.
const INV_ENV = (() => {
  const env = new Float64Array(N_FFT + HOP * (DIM_T - 1));
  for (let t = 0; t < DIM_T; t++) for (let i = 0; i < N_FFT; i++) env[t * HOP + i] += WINDOW[i] * WINDOW[i];
  const inv = new Float64Array(CHUNK);
  for (let i = 0; i < CHUNK; i++) { const e = env[i + PAD]; inv[i] = e > 1e-11 ? 1 / e : 0; }
  return inv;
})();

const reflect = (x: Float32Array, off: number, i: number) => {
  // torch center=True reflect padding of x[off .. off+CHUNK)
  let j = i - PAD;
  if (j < 0) j = -j;
  else if (j >= CHUNK) j = 2 * (CHUNK - 1) - j;
  return x[off + j];
};

const fre = new Float64Array(N_FFT);
const fim = new Float64Array(N_FFT);

/** One chunk of stereo audio starting at `off` -> the model input [1, 4, 1024, 256]
 * (ch0 re, ch0 im, ch1 re, ch1 im). Both channels share one complex FFT (left + i*right). */
export function stftChunk(left: Float32Array, right: Float32Array, off: number, out: Float32Array) {
  const plane = DIM_F * DIM_T;
  for (let t = 0; t < DIM_T; t++) {
    const s = t * HOP;
    for (let i = 0; i < N_FFT; i++) { const w = WINDOW[i]; fre[i] = reflect(left, off, s + i) * w; fim[i] = reflect(right, off, s + i) * w; }
    fft(fre, fim, -1);
    for (let k = 0; k < DIM_F; k++) {
      const nk = (N_FFT - k) & (N_FFT - 1);
      const zr = fre[k], zi = fim[k], cr = fre[nk], ci = -fim[nk]; // Z[k], conj(Z[N-k])
      const idx = k * DIM_T + t;
      out[idx] = (zr + cr) / 2; // L re
      out[plane + idx] = (zi + ci) / 2; // L im
      out[2 * plane + idx] = (zi - ci) / 2; // R re  ((Z - conjZ') / 2i)
      out[3 * plane + idx] = -(zr - cr) / 2; // R im
    }
  }
}

const ore = new Float64Array(N_FFT);
const oim = new Float64Array(N_FFT);
const accL = new Float64Array(N_FFT + HOP * (DIM_T - 1));
const accR = new Float64Array(N_FFT + HOP * (DIM_T - 1));

/** Model output [1, 6, 4, 1024, 256] -> iSTFT of part p, added into dst[p*2 + ch] at `at`.
 * Left and right share one inverse FFT (A + i*B -> a + i*b). */
export function istftChunkAdd(y: Float32Array, dst: Float32Array[], at: number, scale: number) {
  const plane = DIM_F * DIM_T;
  for (let p = 0; p < DRUM_PARTS.length; p++) {
    const base = p * 4 * plane;
    accL.fill(0); accR.fill(0);
    for (let t = 0; t < DIM_T; t++) {
      for (let k = 0; k < BINS; k++) {
        let ar = 0, ai = 0, br = 0, bi = 0;
        if (k < DIM_F) {
          const idx = base + k * DIM_T + t;
          ar = y[idx]; ai = y[idx + plane]; br = y[idx + 2 * plane]; bi = y[idx + 3 * plane];
        }
        if (k === 0 || k === N_FFT / 2) { ai = 0; bi = 0; } // irfft ignores these imaginary parts
        // W[k] = A[k] + i B[k];  W[N-k] = conj(A[k]) + i conj(B[k])
        ore[k] = ar - bi; oim[k] = ai + br;
        if (k > 0 && k < N_FFT / 2) { ore[N_FFT - k] = ar + bi; oim[N_FFT - k] = -ai + br; }
      }
      fft(ore, oim, 1);
      const s = t * HOP;
      for (let i = 0; i < N_FFT; i++) { const w = WINDOW[i] / N_FFT; accL[s + i] += ore[i] * w; accR[s + i] += oim[i] * w; }
    }
    const L = dst[p * 2], R = dst[p * 2 + 1];
    for (let i = 0; i < CHUNK; i++) { const g = INV_ENV[i] * scale; L[at + i] += accL[i + PAD] * g; R[at + i] += accR[i + PAD] * g; }
  }
}

/** audio-separator's MDXC chunk plan for n samples: zero padding, chunk starts in the padded
 * signal, and where the answer sits in the padded output. */
export function chunkPlan(n: number, overlap: number) {
  const hop = Math.floor(CHUNK / overlap);
  const pad = hop - (((n - CHUNK) % hop) + hop) % hop;
  const front = CHUNK - hop;
  const padded = n + pad + 2 * front;
  const starts: number[] = [];
  for (let s = 0; s + CHUNK <= padded; s += hop) starts.push(s);
  return { hop, front, padded, starts };
}

export function siSdr(ref: Float32Array[], est: Float32Array[]) {
  let dot = 0, rr = 0;
  for (let c = 0; c < ref.length; c++) for (let i = 0; i < ref[c].length; i++) { dot += est[c][i] * ref[c][i]; rr += ref[c][i] * ref[c][i]; }
  const a = dot / (rr + 1e-12);
  let tt = 0, ee = 0;
  for (let c = 0; c < ref.length; c++) for (let i = 0; i < ref[c].length; i++) { const t = a * ref[c][i]; tt += t * t; const e = est[c][i] - t; ee += e * e; }
  return 10 * Math.log10(tt / (ee + 1e-12));
}

/** Minimal WAV reader (PCM 16/24/32 and float 32), any channel count -> stereo Float32Arrays. */
export function readWav(buf: ArrayBuffer): { sr: number; ch: Float32Array[] } {
  const v = new DataView(buf);
  let p = 12, fmt = 0, chans = 0, sr = 0, bits = 0;
  while (p + 8 <= v.byteLength) {
    const id = String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3));
    const size = v.getUint32(p + 4, true);
    const body = p + 8;
    if (id === "fmt ") {
      fmt = v.getUint16(body, true); chans = v.getUint16(body + 2, true); sr = v.getUint32(body + 4, true); bits = v.getUint16(body + 14, true);
      if (fmt === 0xfffe) fmt = v.getUint16(body + 24, true); // WAVE_FORMAT_EXTENSIBLE sub-format
    } else if (id === "data") {
      const bps = bits / 8;
      const n = Math.floor(size / (bps * chans));
      const ch = Array.from({ length: chans }, () => new Float32Array(n));
      for (let i = 0; i < n; i++) for (let c = 0; c < chans; c++) {
        const o = body + (i * chans + c) * bps;
        ch[c][i] = fmt === 3 ? v.getFloat32(o, true)
          : bits === 16 ? v.getInt16(o, true) / 32768
          : bits === 24 ? ((v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getInt8(o + 2) << 16)) / 8388608)
          : v.getInt32(o, true) / 2147483648;
      }
      return { sr, ch: chans === 1 ? [ch[0], ch[0].slice()] : ch.slice(0, 2) };
    }
    p = body + size + (size & 1);
  }
  throw new Error("No data chunk in WAV");
}
