"""Phase 8 WebGPU gate: the reference the browser worker is compared to.
Same chain as audio-separator's MDXC demix (chunk 130560, overlap 4, plain average, torch STFT
n_fft 2048 / hop 512 / periodic Hann / center reflect, top bin dropped), but the network is the
exported core on ORT CPU. Writes float32 WAVs to out/<loop>/A/mdx23c_ort[_fp16]/ and prints
SI-SDR vs audio-separator's own output (torch MPS) from the spike.
Usage: python drumsep_reference.py [fp32|fp16] [loop ...]"""
import os, sys, time
import numpy as np, torch, onnxruntime as ort
from common import SPIKE, read, write

PARTS = ["kick", "snare", "toms", "hh", "ride", "crash"]
N_FFT, HOP, DIM_F, CHUNK, OVERLAP = 2048, 512, 1024, 130560, 4
WIN = torch.hann_window(N_FFT, periodic=True)


def stft(x):  # [2, CHUNK] -> [1, 4, 1024, 256]
    s = torch.stft(torch.from_numpy(x), n_fft=N_FFT, hop_length=HOP, window=WIN, center=True, return_complex=False)
    s = s.permute(0, 3, 1, 2).reshape(4, -1, s.shape[2])  # [c*2 (re, im), F, T]
    return s[None, :, :DIM_F, :].numpy()


def istft(y):  # [6, 4, 1024, 256] -> [6, 2, CHUNK]
    y = torch.from_numpy(y)
    y = torch.cat([y, torch.zeros(6, 4, 1, y.shape[-1])], 2).reshape(12, 2, DIM_F + 1, -1).permute(0, 2, 3, 1)
    z = torch.istft(y[..., 0] + 1j * y[..., 1], n_fft=N_FFT, hop_length=HOP, window=WIN, center=True)
    return z.reshape(6, 2, -1).numpy()


def demix(sess, mix):  # mix [2, n]
    hop = CHUNK // OVERLAP
    n = mix.shape[1]
    pad = hop - (n - CHUNK) % hop
    x = np.concatenate([np.zeros((2, CHUNK - hop), np.float32), mix, np.zeros((2, pad + CHUNK - hop), np.float32)], 1)
    acc = np.zeros((6, 2, x.shape[1]), np.float32)
    k = 0
    run = 0.0
    for start in range(0, x.shape[1] - CHUNK + 1, hop):
        t = time.time(); y = sess.run(None, {"spec": stft(x[:, start:start + CHUNK])})[0][0]; run += time.time() - t
        acc[..., start:start + CHUNK] += istft(y); k += 1
    acc /= OVERLAP
    return acc[..., CHUNK - hop: -(pad + CHUNK - hop)], k, run


def sisdr(ref, est):
    ref, est = ref.reshape(-1).astype(np.float64), est.reshape(-1).astype(np.float64)
    a = (est @ ref) / (ref @ ref + 1e-12)
    t = a * ref
    return 10 * np.log10((t @ t) / (((est - t) ** 2).sum() + 1e-12))


prec = sys.argv[1] if len(sys.argv) > 1 else "fp32"
loops = sys.argv[2:] or ["tgheer1", "riesling1"]
model = os.path.join(SPIKE, "models", "mdx", "mdx23c_drumsep_core.onnx" if prec == "fp32" else "mdx23c_drumsep_core_fp16.onnx")
sess = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
for name in loops:
    mix = read(os.path.join(SPIKE, "out", name, "htdemucs_drums.wav")).T.copy()
    t = time.time(); out, chunks, run = demix(sess, mix); total = time.time() - t
    dst = os.path.join(SPIKE, "out", name, "A", "mdx23c_ort" + ("" if prec == "fp32" else "_fp16"))
    scores = []
    for i, p in enumerate(PARTS):
        write(os.path.join(dst, p + ".wav"), out[i].T)
        ref = os.path.join(SPIKE, "out", name, "A", "mdx23c", p + ".wav")
        cmp = os.path.join(SPIKE, "out", name, "A", "mdx23c_ort", p + ".wav") if prec == "fp16" else ref
        scores.append(f"{p} {sisdr(read(cmp).T, out[i]):.1f}")
    print(name, prec, f"{mix.shape[1] / 44100:.1f} s audio, {chunks} chunks, ORT run {run:.1f} s, total {total:.1f} s;",
          "SI-SDR vs", "audio-separator MPS:" if prec == "fp32" else "ORT fp32 ref:", ", ".join(scores), flush=True)
