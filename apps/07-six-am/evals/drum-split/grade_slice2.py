"""Phase 8 slice 2 grade (data-evals, E7): do the Melody & FX listening aids move each real stem's
energy into the part they claim? Measured on the app's own aid parts (Held, Struck, Centre, Wide, Low,
Mid, High), read from the page's memory by slice1_browser.mjs (AIDS=1) into
$SPIKE_DIR/out/<loop>/app/<tag>/.

Projection (the metric): each aid part is least-squares fit by every truth source of the loop: each
active "other" stem on its own (not drums, not bass, not vocals), plus the summed drums, bass and
vocals, each through its own short FIR (lags +-1 ms, BSS-Eval style, so htdemucs's small phase
changes are allowed). E_s(p) = energy of stem s's fitted part of aid part p. For one aid, the stem's
move in dB is 10 log10(E_s(p) / E_s(q)), between the part it should land in (p) and the other part (q).

Truth class of each stem, measured on the stem itself (never by its name):
  sustain   per onset (librosa, the drum grader's detector), the drop from the onset's peak level
            (RMS 23 ms frames, max within 30 ms) to its level 200 ms later; median over onsets.
            "sustained" = median drop <= 3 dB (or < 2 onsets and active in >= 50 % of frames);
            "struck" = median drop >= 9 dB; otherwise "between" (reported, not barred).
  width     side / mid energy, dB (S = (L-R)/2, M = (L+R)/2). "centre" <= -10 dB; "wide" >= -3 dB.
  band      share of the stem's energy under 250 Hz / 250 Hz-2.5 kHz / over 2.5 kHz (the app's edges);
            the stem's band = the one holding >= 60 % (else "spread").
Bar (evals.md E7): the right part carries >= 6 dB more of the stem than the other part(s).
Run: SPIKE_DIR=~/sixam-spike python grade_slice2.py [tag]   (writes out/slice2_<tag>.json)
"""
import glob, json, os, sys
import numpy as np, librosa
from scipy.signal import butter, sosfiltfilt
from grade_drumsplit import DIRS, group_of, exact_start, rd, fir_parts, flat
from common import SPIKE, MT, SR

TAG = sys.argv[1] if len(sys.argv) > 1 else "s2"
LOOPS = sys.argv[2].split(",") if len(sys.argv) > 2 else ["tgheer1", "tgheer2", "riesling1", "riesling2", "chardonnay1"]
AIDS = {"held": ["held", "struck"], "stereo": ["centre", "wide"], "bands": ["low", "mid", "high"]}
LAGS = int(round(0.001 * SR))


def role(song, name, x):
    n = name.lower()
    if group_of(song, name, x): return "drums"
    if song == "riesling" and name.startswith(tuple("%02d_" % i for i in range(1, 32))): return "drums"  # Riesling_Full_1 is all percussion
    if "vox" in n: return "vocals"
    if song == "chardonnay" and ("04_bass" in n or "sub bass" in n): return "bass"
    if song == "tgheer" and "bass" in n: return "bass"
    return "other"


def sustain(x):
    m = x.mean(1).astype(np.float32); hop = 512
    rms = librosa.feature.rms(y=m, frame_length=1024, hop_length=hop)[0]; db = 20 * np.log10(rms + 1e-9)
    env = librosa.onset.onset_strength(y=m, sr=SR, hop_length=256)
    on = librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=256, units="time", delta=0.1)
    act = float((db > np.percentile(db, 95) - 20).mean())
    drops = []
    for t in on:
        a = int(t * SR / hop); w = int(0.03 * SR / hop) + 1; b = a + int(0.2 * SR / hop)
        if b < len(db): drops.append(db[a:a + w + 1].max() - db[b])
    d = float(np.median(drops)) if drops else 0.0
    if len(drops) < 2: cls = "sustained" if act >= 0.5 else "between"
    else: cls = "sustained" if d <= 3 else "struck" if d >= 9 else "between"
    return cls, round(d, 1), round(act, 2)


def width(x):
    M = (x[:, 0] + x[:, 1]) / 2; S = (x[:, 0] - x[:, 1]) / 2
    w = 10 * np.log10((S @ S + 1e-20) / (M @ M + 1e-20))
    return ("centre" if w <= -10 else "wide" if w >= -3 else "between"), round(float(w), 1)


LP = butter(8, 250, "low", fs=SR, output="sos"); HP = butter(8, 2500, "high", fs=SR, output="sos")


def band(x):
    e = (x ** 2).sum(); lo = (sosfiltfilt(LP, x, axis=0) ** 2).sum(); hi = (sosfiltfilt(HP, x, axis=0) ** 2).sum()
    sh = {"low": lo / e, "high": hi / e}; sh["mid"] = max(0.0, 1 - sh["low"] - sh["high"])
    top = max(sh, key=sh.get)
    return (top if sh[top] >= 0.6 else "spread"), {k: round(float(v), 2) for k, v in sh.items()}


def main():
    meta = json.load(open(os.path.join(SPIKE, "data", "loops.json"))); res = {}
    for loop in LOOPS:
        m = meta[loop]; a, n = exact_start(loop, m); g = m["gain"]
        d = os.path.join(SPIKE, "out", loop, "app", TAG)
        parts = {p: rd(os.path.join(d, f"{p}.wav")) for p in ["other", "held", "struck", "centre", "wide", "low", "mid", "high"]}
        n = min(n, len(parts["other"]))
        src = {"drums": 0, "bass": 0, "vocals": 0}; stems = {}
        for dd in DIRS[m["song"]]:
            for p in sorted(glob.glob(os.path.join(MT, dd, "*.wav"))):
                x = rd(p, a, a + n)
                if len(x) == 0: continue
                x = np.pad(x, ((0, n - len(x)), (0, 0))) * g
                name = os.path.basename(p)[:-4]; r = role(m["song"], name + ".wav", x)
                if r == "other":
                    if 10 * np.log10((x ** 2).mean() + 1e-20) > -50: stems[name] = x
                else: src[r] = src[r] + x
        groups = {**stems, **{k: v for k, v in src.items() if not np.isscalar(v)}}
        info = {s: {"rms_db": round(float(10 * np.log10((x ** 2).mean())), 1), "sustain": sustain(x), "width": width(x), "band": band(x)} for s, x in stems.items()}
        E = {}
        for p in ["held", "struck", "centre", "wide", "low", "mid", "high"]:
            fp = fir_parts(parts[p][:n], groups, LAGS); E[p] = {k: float(flat(v) @ flat(v)) for k, v in fp.items()}
            tot = sum(E[p].values()); print(loop, p, "explained by other stems %.0f%%" % (100 * sum(E[p][s] for s in stems) / tot), flush=True)
        db = lambda s, p, q: round(float(10 * np.log10((E[p][s] + 1e-20) / (E[q][s] + 1e-20))), 1)
        rows = {}
        for s in stems:
            i = info[s]
            rows[s] = {**i, "held-struck": db(s, "held", "struck"), "wide-centre": db(s, "wide", "centre"),
                       "low-vs-rest": round(float(10 * np.log10(E["low"][s] / (E["mid"][s] + E["high"][s] + 1e-20))), 1),
                       "mid-vs-rest": round(float(10 * np.log10(E["mid"][s] / (E["low"][s] + E["high"][s] + 1e-20))), 1),
                       "high-vs-rest": round(float(10 * np.log10(E["high"][s] / (E["low"][s] + E["mid"][s] + 1e-20))), 1)}
            print(loop, s, rows[s], flush=True)
        res[loop] = {"stems": rows, "other_vs_truth_explained": None}
    json.dump(res, open(os.path.join(SPIKE, "out", f"slice2_{TAG}.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
