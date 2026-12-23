"""Step 3: build each model's part estimates, then SI-SDR, leakage and onset F vs truth.

Estimates per loop and source (A = htdemucs drums, U = true drum sum):
- timbrica: kick, snare(=clap/snare) from the nets; hats from the residual by
  'hp' (4th-order zero-phase high-pass at 6 kHz) or 'hpss' (librosa HPSS percussive, then the same high-pass).
- mdx23c: kick, snare, hh -> hats.
- bands: no-model fallback on the drum stem (kick = low-pass 120 Hz, snare = band-pass 150 Hz-4 kHz, hats = high-pass 6 kHz).
Metrics (stereo, channels concatenated):
- SI-SDR (dB, higher better).
- leak (dB, lower better): zero-lag least-squares projection of the estimate on all truth groups
  (+ the non-drum part of the mix); energy of the other groups' components over the target's.
- hats_lenient: the same hats estimate scored against hats + cymbals + perc (shakers, congas,
  percussion loops), since no model has a shaker/percussion class and a listener hears them as "the tops".
- onset F (kick and snare only): librosa onsets on estimate vs on truth, +-50 ms, greedy one-to-one.
"""
import os, csv, json
import numpy as np, librosa
from scipy.signal import butter, sosfiltfilt
from common import SPIKE, SR, read, write, loops, loop_dir

HP = butter(4, 6000, "high", fs=SR, output="sos")
LP120 = butter(4, 120, "low", fs=SR, output="sos")
BP = butter(2, [150, 4000], "band", fs=SR, output="sos")


def f(sos, x):
    return sosfiltfilt(sos, x, axis=0).astype(np.float32)


def hats_hpss(x):
    out = []
    for c in range(2):
        S = librosa.stft(x[:, c], n_fft=2048, hop_length=512)
        _, P = librosa.decompose.hpss(S, margin=1.0)
        out.append(librosa.istft(P, hop_length=512, length=len(x)))
    return f(HP, np.stack(out, 1))


def flat(x):
    return x.T.reshape(-1).astype(np.float64)


def si_sdr(est, ref):
    e, r = flat(est), flat(ref)
    a = (e @ r) / (r @ r + 1e-12); t = a * r
    return 10 * np.log10((t @ t) / ((e - t) @ (e - t) + 1e-12) + 1e-12)


def leak(est, target, truths):
    names = [k for k in truths if np.abs(truths[k]).max() > 0]
    R = np.stack([flat(truths[k]) for k in names], 1)
    coef, *_ = np.linalg.lstsq(R, flat(est), rcond=None)
    comp = {k: coef[i] * R[:, i] for i, k in enumerate(names)}
    tgt = sum(comp[k] for k in target)
    oth = sum(v for k, v in comp.items() if k not in target)
    return 10 * np.log10((oth @ oth + 1e-12) / (tgt @ tgt + 1e-12))


def onsets(x):
    y = x.mean(1)
    env = librosa.onset.onset_strength(y=y, sr=SR, hop_length=256)
    return librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=256, units="time", delta=0.1)


def onset_f(est, ref, tol=0.05):
    e, r = onsets(est), list(onsets(ref))
    if len(r) == 0 or len(e) == 0:
        return 0.0
    hit = 0
    for t in e:
        if r:
            j = int(np.argmin([abs(t - q) for q in r]))
            if abs(r[j] - t) <= tol:
                hit += 1; r.pop(j)
    p, rc = hit / len(e), hit / len(onsets(ref))
    return 0.0 if hit == 0 else 2 * p * rc / (p + rc)


def estimates(name, src, drum):
    o = os.path.join(SPIKE, "out", name, src)
    est = {}
    for mode in ["wiener", "mask"]:
        d = os.path.join(o, f"timbrica-{mode}")
        rest = read(os.path.join(d, "rest.wav"))
        est[f"timbrica-{mode}-hp"] = {"kick": read(os.path.join(d, "kick.wav")), "snare": read(os.path.join(d, "snare.wav")), "hats": f(HP, rest)}
        hh = hats_hpss(rest)
        est[f"timbrica-{mode}-hpss"] = {**est[f"timbrica-{mode}-hp"], "hats": hh}
        write(os.path.join(d, "hats_hp.wav"), est[f"timbrica-{mode}-hp"]["hats"]); write(os.path.join(d, "hats_hpss.wav"), hh)
    m = os.path.join(o, "mdx23c")
    est["mdx23c"] = {"kick": read(os.path.join(m, "kick.wav")), "snare": read(os.path.join(m, "snare.wav")), "hats": read(os.path.join(m, "hh.wav"))}
    est["bands"] = {"kick": f(LP120, drum), "snare": f(BP, drum), "hats": f(HP, drum)}
    return est


def main():
    rows = []
    for name in loops():
        d = loop_dir(name)
        truths = {k[5:-4]: read(os.path.join(d, k)) for k in os.listdir(d) if k.startswith("true_")}
        mix = read(os.path.join(d, "mix.wav")); dt = read(os.path.join(d, "drums_true.wav"))
        n = min(len(mix), *(len(v) for v in truths.values()))
        for src in ["A", "U"]:
            drum = read(os.path.join(SPIKE, "out", name, "htdemucs_drums.wav")) if src == "A" else dt
            tr = dict(truths)
            if src == "A":
                tr["nondrum"] = mix - dt
            for model, parts in estimates(name, src, drum).items():
                if "kicksnare" in tr:
                    pairs = [("kicksnare", parts["kick"] + parts["snare"], ["kicksnare"]), ("hats", parts["hats"], ["hats"])]
                else:
                    pairs = [(p, parts[p], [p]) for p in ["kick", "snare", "hats"]]
                lenient = [k for k in ["hats", "cymbals", "perc"] if k in tr and np.abs(tr[k]).max() > 0]
                pairs.append(("hats_lenient", parts["hats"], lenient))
                for part, e, tgt in pairs:
                    e = e[:n]; t = sum(tr[k] for k in tgt)[:n]
                    trn = {k: v[:n] for k, v in tr.items()}
                    row = {"loop": name, "src": src, "model": model, "part": part,
                           "sisdr": round(si_sdr(e, t), 2), "leak": round(leak(e, tgt, trn), 2),
                           "onsetF": round(onset_f(e, t), 3) if part in ("kick", "snare") else ""}
                    rows.append(row); print(row, flush=True)
    with open(os.path.join(SPIKE, "out", "metrics.csv"), "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)


if __name__ == "__main__":
    main()
