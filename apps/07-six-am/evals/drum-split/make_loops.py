"""Step 1: pick 16-bar sections, write mix.wav, drums_true.wav and one truth WAV per group.

Group rules (no listening):
- kick: Kick stems. Chardonnay's 01_KickSnare is one stem and cannot be split into a clean truth
  (a first try by onset window + centroid mislabelled hits), so Chardonnay keeps a combined
  "kicksnare" truth and is left out of the per-part kick and snare means.
- snare (= clap/snare): Clap*, Snare*. Tgheer ElecDrum1-3 go to snare if their energy-weighted
  spectral centroid is 700 Hz - 6 kHz and <35 % of energy is below 150 Hz, else to perc.
- hats: HiHat / Hat. cymbals: Crash, ReverseCrash. perc: everything else in the drum folders
  (shaker, congas, percussion, loops, fill, timpani, bell).
"""
import json
import os
import sys
import glob
import numpy as np
from common import MT, SR, read, write, loop_dir

SONGS = {
    "tgheer": {"bpm": 118.0, "dirs": ["MustafaAlbazy_Tgheer_Full"], "drumdirs": None, "n": 2},
    "riesling": {"bpm": 125.0, "dirs": ["JPLantieri_Riesling_Full_1", "JPLantieri_Riesling_Full_2"],
                 "drumdirs": ["JPLantieri_Riesling_Full_1"], "n": 2},
    "chardonnay": {"bpm": 125.0, "dirs": ["JPLantieri_ChardonnayLektrixRemix_Full"], "drumdirs": None, "n": 1},
}
BARS = 16


def centroid_stats(x):
    m = x.mean(1)
    spec = np.abs(np.fft.rfft(m[: SR * 60] if len(m) > SR * 60 else m)) ** 2
    f = np.fft.rfftfreq(len(m[: SR * 60] if len(m) > SR * 60 else m), 1 / SR)
    c = float((f * spec).sum() / (spec.sum() + 1e-12))
    low = float(spec[f < 150].sum() / (spec.sum() + 1e-12))
    return c, low


def classify(song, name, x):
    n = name.lower()
    if song == "tgheer":
        if "kick" in n: return "kick", None
        if "clap" in n or "snare" in n: return "snare", None
        if "elecdrum" in n:
            c, low = centroid_stats(x)
            return ("snare" if 700 <= c <= 6000 and low < 0.35 else "perc"), {"centroid_hz": round(c), "low_share": round(low, 3)}
        if "hat" in n: return "hats", None
        if "shaker" in n: return "perc", None
        return None, None  # non-drum
    if song == "riesling":
        if not name.startswith(tuple("%02d_" % i for i in range(1, 32))): return None, None
        if "kick" in n: return "kick", None
        if "snare" in n: return "snare", None
        if "hihat" in n: return "hats", None
        if "crash" in n: return "cymbals", None
        return "perc", None
    if song == "chardonnay":
        if "kicksnare" in n: return "kicksnare", None
        if "hihat" in n: return "hats", None
        if "percussion" in n: return "perc", None
        return None, None


def bar_rms(x, start, bar_len, nbars):
    out = []
    for b in range(nbars):
        s = int(start + b * bar_len); e = int(s + bar_len)
        seg = x[s:e]
        out.append(np.sqrt((seg ** 2).mean()) if len(seg) else 0.0)
    return np.array(out)


def first_onset(x):
    m = np.abs(x.mean(1)); i = np.where(m > 0.3 * m.max())[0]
    return int(i[0]) if len(i) else 0


def main():
    meta = {}
    for song, cfg in SONGS.items():
        stems = []
        for d in cfg["dirs"]:
            for p in sorted(glob.glob(os.path.join(MT, d, "*.wav"))):
                stems.append(p)
        L = 0; groups = {}; info = {}; allsum = None; drums = None; loaded = []
        for p in stems:
            x = read(p); loaded.append((p, x)); L = max(L, len(x))
        mix = np.zeros((L, 2), np.float32)
        tr = {k: np.zeros((L, 2), np.float32) for k in ["kick", "snare", "hats", "cymbals", "perc"]}
        for p, x in loaded:
            name = os.path.basename(p)
            g, st = classify(song, name, x)
            mix[: len(x)] += x
            if g:
                tr.setdefault(g, np.zeros((L, 2), np.float32))
                tr[g][: len(x)] += x
        if not tr["kick"].any():
            del tr["kick"], tr["snare"]
            info[name] = {"group": g or "non-drum", **({"stats": st} if st else {})}
        bar = 60.0 / cfg["bpm"] * 4 * SR
        sel = [k for k in ["kick", "snare", "kicksnare", "hats"] if k in tr]
        t0 = first_onset(tr[sel[0]]) % int(bar)
        nb = int((L - t0) // bar)
        e = {k: bar_rms(tr[k], t0, bar, nb) for k in sel}
        ref = {k: e[k].max() for k in e}
        active = np.all([e[k] > ref[k] * 10 ** (-20 / 20) for k in e], axis=0)  # all three within 20 dB of their max
        score = np.min([e[k] / ref[k] for k in e], axis=0)
        cands = []
        for s in range(0, nb - BARS + 1):
            if active[s: s + BARS].sum() >= BARS - 2:  # phrases end on a 1-bar drop
                cands.append((score[s: s + BARS].mean(), s))
        cands.sort(reverse=True)
        chosen = []
        for sc, s in cands:
            if all(abs(s - c) >= BARS for c in chosen):
                chosen.append(s)
            if len(chosen) == cfg["n"]:
                break
        if len(chosen) < cfg["n"]:
            print("WARN", song, "only", len(chosen), "fully active sections", file=sys.stderr)
        for i, s in enumerate(chosen):
            a = int(t0 + s * bar); b = int(a + BARS * bar)
            name = f"{song}{i + 1}"
            seg = {k: v[a:b] for k, v in tr.items()}
            m = mix[a:b]
            peak = max(np.abs(m).max(), 1e-9); g = 0.89 / peak  # -1 dBFS, same gain on every file
            d = loop_dir(name)
            write(os.path.join(d, "mix.wav"), m * g)
            drums = sum(seg.values())
            write(os.path.join(d, "drums_true.wav"), drums * g)
            for k, v in seg.items():
                write(os.path.join(d, f"true_{k}.wav"), v * g)
            meta[name] = {"song": song, "bpm": cfg["bpm"], "start_s": round(a / SR, 3), "bars": BARS,
                          "start_bar": s, "len_s": round((b - a) / SR, 3), "gain": float(g),
                          "group_rms_db": {k: round(float(10 * np.log10(((v * g) ** 2).mean() + 1e-12)), 1) for k, v in seg.items()}}
            print(name, meta[name])
        meta[song + "_stems"] = info
    with open(os.path.join(loop_dir(""), "loops.json"), "w") as f:
        json.dump(meta, f, indent=1)


if __name__ == "__main__":
    main()
