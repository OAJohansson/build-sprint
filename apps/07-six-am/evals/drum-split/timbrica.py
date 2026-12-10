"""Timbrica kick/snare/toms ONNX (fp16) in onnxruntime CPU. STFT on the host, as in the browser tool.

Card: magnitude STFT n_fft 4096, hop 1024, 2048 bins, 512 frames per chunk; output is a soft mask.
Shipping config per card: three masks, alpha-Wiener 2.0, rest = mix - sum.
"""
import os, time
import numpy as np, torch
import onnxruntime as ort
from common import SPIKE

NFFT, HOP, FR = 4096, 1024, 512
MODELS = {"kick": "drums-kick-fp16.onnx", "snare": "drums-snare-r2-fp16.onnx", "toms": "drums-toms-fp16.onnx"}
_sess = {}


def sessions():
    if not _sess:
        so = ort.SessionOptions(); so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
        for k, f in MODELS.items():
            _sess[k] = ort.InferenceSession(os.path.join(SPIKE, "models", "timbrica", f), so, providers=["CPUExecutionProvider"])
    return _sess


def stft(x):  # x [n,2] -> complex [2, 2049, T]
    w = torch.hann_window(NFFT)
    return torch.stft(torch.from_numpy(x.T.copy()), NFFT, HOP, window=w, center=True, return_complex=True)


def istft(S, n):
    w = torch.hann_window(NFFT)
    return torch.istft(S, NFFT, HOP, window=w, center=True, length=n).numpy().T


def separate(x, mode="wiener", alpha=2.0):
    """x [n,2] drum stem -> dict kick/snare/toms/rest [n,2], plus seconds spent in the nets."""
    S = stft(x); mag = S.abs()[:, :2048].numpy().astype(np.float32)
    T = mag.shape[-1]; nch = int(np.ceil(T / FR))
    pad = np.zeros((2, 2048, nch * FR), np.float32); pad[..., :T] = mag
    masks = {}; t0 = time.time()
    for k, s in sessions().items():
        outs = [s.run(None, {"mag": pad[None, :, :, c * FR:(c + 1) * FR]})[0][0] for c in range(nch)]
        m = np.concatenate(outs, axis=-1)[..., :T]
        masks[k] = np.concatenate([m, m[:, -1:]], axis=1)  # reuse top bin mask for Nyquist
    net_s = time.time() - t0
    M = np.abs(S.numpy())
    if mode == "wiener":
        P = {k: (m * M) ** alpha for k, m in masks.items()}
        rest = np.clip(1 - sum(masks.values()), 0, 1) * M
        den = sum(P.values()) + rest ** alpha + 1e-10
        gains = {k: P[k] / den for k in P}
    else:
        gains = masks
    out = {k: istft(S * torch.from_numpy(g.astype(np.float32)), len(x)) for k, g in gains.items()}
    out["rest"] = x - out["kick"] - out["snare"] - out["toms"]
    return out, net_s
