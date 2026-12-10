"""Independent grade of the Phase 8 drum-split spike (grader, not builder).

Rebuilds the truth per stem from the raw multitracks (same window and gain as loops.json), so the
top part can be scored two ways, then scores the spike's existing outputs. No model is run here.

Groups (per stem, measured; see the grade write-up for the table):
  kick, snare (= clap/snare; Tgheer adds ElecDrum2), hihat, shaker (Tgheer 11_Shaker, Riesling
  07_Shakers, Chardonnay 03_Percussion: 82 % of its energy above 6 kHz, centroid 9 kHz),
  perc_bright (other perc stems with >= 40 % energy above 6 kHz: Riesling Loop1, Percussion02,
  Percussion14), perc_low (the rest), cymbals, nondrum (mix - drums; pipeline A only).
  Chardonnay: kicksnare instead of kick and snare.
Top definitions: hihat ("hi-hat only"), hihat+shaker ("hats & shakers"), and, for information,
  hihat+shaker+perc_bright ("all bright tops").
Metrics (stereo):
  sisdr      scale-invariant SDR, dB.
  leak       lag-aware: least-squares fit of the estimate by every group, each through its own
             FIR filter with lags -5..+5 ms (441 taps, BSS-Eval style); energy of the non-target
             groups' parts over the target's part, dB (lower is better).
  leak0      the same with zero lag only (what the spike reported).
  Faud       F counting only estimate onsets within 15 dB of the estimate's median level at the
             target's hits (leaked hits 15+ dB down are not heard as hits).
  F, P, R    onsets (librosa, hop 256, delta 0.1, same detector as the spike) on estimate vs
             truth, +-30 ms, greedy one-to-one.
  contrast   median level (RMS 0-40 ms after the onset) of the estimate at the target's truth
             onsets minus at other drum groups' truth onsets that are > 50 ms from any target
             onset, dB. "How much louder the hits you should tap are than the leaked ones."
Run: SPIKE_DIR=~/sixam-spike python grade_drumsplit.py  (writes out/grade.csv)
"""
import csv, glob, json, os
import numpy as np, soundfile as sf, librosa
from scipy.signal import butter, sosfiltfilt, fftconvolve
from scipy.linalg import cho_factor, cho_solve
from common import MT, SPIKE, SR

K = int(round(0.005 * SR))  # 220 samples each side
TOL = 0.03
_CACHE = {}
DIRS = {"tgheer": ["MustafaAlbazy_Tgheer_Full"], "riesling": ["JPLantieri_Riesling_Full_1", "JPLantieri_Riesling_Full_2"],
        "chardonnay": ["JPLantieri_ChardonnayLektrixRemix_Full"]}
DRUMDIR = {"tgheer": None, "riesling": "JPLantieri_Riesling_Full_1", "chardonnay": None}
LP120 = butter(4, 120, "low", fs=SR, output="sos")
BP = butter(2, [150, 4000], "band", fs=SR, output="sos")
HP = butter(4, 6000, "high", fs=SR, output="sos")


def group_of(song, name, x):
    n = name.lower()
    if song == "tgheer":
        if "kick" in n: return "kick"
        if "clap" in n or "snare" in n or "elecdrum2" in n: return "snare"
        if "elecdrum" in n: return "perc_low"
        if "hat" in n: return "hihat"
        if "shaker" in n: return "shaker"
        return None
    if song == "riesling":
        if not name.startswith(tuple("%02d_" % i for i in range(1, 32))): return None
        if "kick" in n: return "kick"
        if "snare" in n: return "snare"
        if "hihat" in n: return "hihat"
        if "shaker" in n: return "shaker"
        if "crash" in n: return "cymbals"
        m = x.mean(1); S = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR)
        return "perc_bright" if S[f > 6000].sum() / (S.sum() + 1e-20) >= 0.4 else "perc_low"
    if song == "chardonnay":
        if "kicksnare" in n: return "kicksnare"
        if "hihat" in n: return "hihat"
        if "percussion" in n: return "shaker"
        return None


def rd(p, a=None, b=None):
    x, sr = sf.read(p, dtype="float64", always_2d=True, start=a or 0, stop=b)
    assert sr == SR
    return np.repeat(x, 2, 1) if x.shape[1] == 1 else x


def exact_start(loop, m):
    """loops.json rounds start_s to 1 ms; recover the exact sample by matching the spike's kick truth."""
    a = int(round(m["start_s"] * SR)); ck = m["song"] == "chardonnay"
    ref = rd(os.path.join(SPIKE, "data", loop, "true_kicksnare.wav" if ck else "true_kick.wav"))
    src = os.path.join(MT, DIRS[m["song"]][0], "01_KickSnare.wav" if ck else "01_Kick.wav")
    errs = [(np.abs(rd(src, a + d, a + d + len(ref)) * m["gain"] - ref).max(), d) for d in range(-25, 26)]
    return a + min(errs)[1], len(ref)


def truths(loop, m):
    a, n = exact_start(loop, m); g = m["gain"]
    tr, mix, members = {}, np.zeros((n, 2)), {}
    for d in DIRS[m["song"]]:
        for p in sorted(glob.glob(os.path.join(MT, d, "*.wav"))):
            x = rd(p, a, a + n)
            if len(x) == 0: continue
            x = np.pad(x, ((0, n - len(x)), (0, 0))) * g
            mix += x
            grp = group_of(m["song"], os.path.basename(p), x)
            if grp and np.abs(x).max() > 1e-6:
                tr[grp] = tr.get(grp, 0) + x; members.setdefault(grp, []).append(os.path.basename(p))
    drums = sum(tr.values())
    tr["nondrum"] = mix - drums
    return tr, mix, drums, members


def flat(x): return x.T.reshape(-1)


def si_sdr(e, r):
    e, r = flat(e), flat(r); a = (e @ r) / (r @ r + 1e-20); t = a * r
    return 10 * np.log10((t @ t) / ((e - t) @ (e - t) + 1e-20) + 1e-20)


def fir_parts(est, groups, lags=K):
    """Least-squares est ~ sum_g h_g * s_g with h_g on lags -lags..lags. Returns {g: filtered s_g}."""
    names = list(groups); G = len(names); L = 2 * lags + 1; N = len(est)
    nfft = 1 << int(np.ceil(np.log2(N + 2 * L)))
    D = 2 * lags

    def xc(A, B, dmax):  # xc[d] = sum_n a(n) b(n+d), d in -dmax..dmax
        r = np.fft.irfft(np.conj(A) * B, nfft)
        return np.concatenate([r[-dmax:], r[: dmax + 1]])
    key = (tuple((k, id(groups[k])) for k in names), lags, N)
    if key not in _CACHE:  # the Gram matrix depends only on the truths: factor once per loop and source
        F = [[np.fft.rfft(groups[k][:, c], nfft) for k in names] for c in range(2)]
        gram = np.zeros((G * L, G * L)); kk = np.arange(-lags, lags + 1)
        for c in range(2):
            for i in range(G):
                for j in range(i, G):
                    r = xc(F[c][i], F[c][j], D)  # index d + D
                    blk = r[(kk[:, None] - kk[None, :]) + D]  # G[(i,k),(j,k2)] = xc(s_i, s_j)[k - k2]
                    gram[i * L:(i + 1) * L, j * L:(j + 1) * L] += blk
                    if j != i:
                        gram[j * L:(j + 1) * L, i * L:(i + 1) * L] += blk.T
        lam = 1e-9 * np.trace(gram) / len(gram)
        _CACHE.clear()
        _CACHE[key] = (F, cho_factor(gram + lam * np.eye(len(gram))))
    F, cf = _CACHE[key]
    rhs = np.zeros(G * L)
    for c in range(2):
        E = np.fft.rfft(est[:, c], nfft)
        for i in range(G):
            rhs[i * L:(i + 1) * L] += xc(F[c][i], E, lags)
    h = cho_solve(cf, rhs)
    out = {}
    for i, k in enumerate(names):
        hk = h[i * L:(i + 1) * L]
        out[k] = np.stack([fftconvolve(groups[k][:, c], hk)[lags:lags + N] for c in range(2)], 1)
    return out


def leak(est, target, groups, lags):
    gs = {k: v for k, v in groups.items() if np.abs(v).max() > 1e-6}
    parts = fir_parts(est, gs, lags) if lags else None
    if not lags:
        names = list(gs); R = np.stack([flat(gs[k]) for k in names], 1)
        coef, *_ = np.linalg.lstsq(R, flat(est), rcond=None)
        parts = {k: coef[i] * gs[k] for i, k in enumerate(names)}
    t = sum(flat(parts[k]) for k in target if k in parts); o = sum(flat(v) for k, v in parts.items() if k not in target)
    return 10 * np.log10((o @ o + 1e-20) / (t @ t + 1e-20))


def onsets(x):
    y = x.mean(1).astype(np.float32)
    env = librosa.onset.onset_strength(y=y, sr=SR, hop_length=256)
    return librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=256, units="time", delta=0.1)


def onset_fpr(e_on, r_on):
    r = list(r_on); hit = 0
    for t in e_on:
        if r:
            j = int(np.argmin(np.abs(np.array(r) - t)))
            if abs(r[j] - t) <= TOL: hit += 1; r.pop(j)
    if hit == 0: return 0.0, 0.0, 0.0
    p, rc = hit / len(e_on), hit / len(r_on)
    return 2 * p * rc / (p + rc), p, rc


def level_at(x, ts):
    m = x.mean(1); w = int(0.04 * SR); out = []
    for t in ts:
        s = int(t * SR); seg = m[s:s + w]
        if len(seg): out.append(10 * np.log10((seg ** 2).mean() + 1e-20))
    return np.array(out)


def contrast(est, target, tr_on):
    tgt = np.sort(tr_on["_target"])
    oth = np.concatenate([v for k, v in tr_on.items() if k != "_target"] or [np.array([])])
    oth = np.array([t for t in oth if len(tgt) == 0 or np.min(np.abs(tgt - t)) > 0.05])
    if len(tgt) == 0 or len(oth) == 0: return float("nan")
    return float(np.median(level_at(est, tgt)) - np.median(level_at(est, oth)))


def f(sos, x): return sosfiltfilt(sos, x, axis=0)


def estimates(loop, src, drum):
    o = os.path.join(SPIKE, "out", loop, src); w = os.path.join(o, "timbrica-wiener"); m = os.path.join(o, "mdx23c")
    r = lambda p: rd(p)
    return {
        "timbrica": {"kick": r(f"{w}/kick.wav"), "snare": r(f"{w}/snare.wav"), "top": r(f"{w}/hats_hpss.wav"), "top_hp": r(f"{w}/hats_hp.wav")},
        "mdx23c": {"kick": r(f"{m}/kick.wav"), "snare": r(f"{m}/snare.wav"), "top": r(f"{m}/hh.wav"), "top_hh+ride": r(f"{m}/hh.wav") + r(f"{m}/ride.wav")},
        "bands": {"kick": f(LP120, drum), "snare": f(BP, drum), "top": f(HP, drum)},
    }


def main():
    meta = json.load(open(os.path.join(SPIKE, "data", "loops.json")))
    loops = [k for k in meta if not k.endswith("_stems")]
    rows, info = [], {}
    for loop in loops:
        m = meta[loop]
        tr, mix, drums, members = truths(loop, m)
        ref_mix = rd(os.path.join(SPIKE, "data", loop, "mix.wav"))
        n = min(len(ref_mix), len(mix))
        info[loop] = {"members": members, "mix_max_abs_diff_vs_spike": float(np.abs(ref_mix[:n] - mix[:n]).max()),
                      "rms_db": {k: round(float(10 * np.log10((v ** 2).mean() + 1e-20)), 1) for k, v in tr.items()}}
        print(loop, info[loop], flush=True)
        ck = "kicksnare" in tr
        tops = {"hihat": ["hihat"], "hats+shakers": ["hihat", "shaker"], "bright-tops": ["hihat", "shaker", "perc_bright"]}
        for src in ["A", "U"]:
            drum = rd(os.path.join(SPIKE, "out", loop, "htdemucs_drums.wav")) if src == "A" else drums
            gs = {k: v[:n] for k, v in tr.items() if not (src == "U" and k == "nondrum")}
            est_all = estimates(loop, src, drum)
            tr_on = {k: onsets(v) for k, v in gs.items() if k != "nondrum" and np.abs(v).max() > 1e-6}
            for model, parts in est_all.items():
                jobs = []
                if ck:
                    jobs.append(("kicksnare", parts["kick"] + parts["snare"], ["kicksnare"], "kicksnare"))
                else:
                    jobs += [("kick", parts["kick"], ["kick"], "kick"), ("clap/snare", parts["snare"], ["snare"], "snare")]
                for pk in [k for k in parts if k.startswith("top")]:
                    for tname, tg in tops.items():
                        if tname == "bright-tops" and "perc_bright" not in gs: continue
                        jobs.append((f"{pk}:{tname}", parts[pk], tg, tname))
                for part, e, tgt, _ in jobs:
                    e = e[:n]; t = sum(gs[k] for k in tgt if k in gs)
                    t_on = onsets(t)  # onsets of the summed target truth (not a pooled list, which double-counts)
                    e_on = onsets(e); Fv, P, R = onset_fpr(e_on, t_on)
                    hit = np.median(level_at(e, t_on)) if len(t_on) else 0.0
                    e_aud = np.array([t for t, lv in zip(e_on, level_at(e, e_on)) if lv - hit > -15])
                    Fa = onset_fpr(e_aud, t_on)[0] if len(e_aud) else 0.0
                    row = {"loop": loop, "src": src, "model": model, "part": part, "sisdr": round(si_sdr(e, t), 2),
                           "leak": round(leak(e, tgt, gs, K), 2), "leak0": round(leak(e, tgt, gs, 0), 2),
                           "F": round(Fv, 3), "Faud": round(Fa, 3), "P": round(P, 3), "R": round(R, 3), "contrast": round(contrast(e, tgt, {**{k: v for k, v in tr_on.items() if k not in tgt}, "_target": t_on}, ), 1)}
                    rows.append(row); print(row, flush=True)
    out = os.path.join(SPIKE, "out", "grade.csv")
    with open(out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    json.dump(info, open(os.path.join(SPIKE, "out", "grade_truth.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
