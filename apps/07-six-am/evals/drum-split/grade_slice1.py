"""Phase 8 slice 1 grade (data-evals): E1-E3 on the app's OWN drum parts (browser, pipeline as shipped:
in-browser htdemucs drums -> MDX23C fp16 WebGPU -> Kick / Claps & snares / Hats & shakers), read from the
page's memory by slice1_browser.mjs into $SPIKE_DIR/out/<loop>/app/<tag>/. Same metrics and truth as
grade_drumsplit.py (onset F +-30 ms, Faud, lag-aware leak, SI-SDR, contrast). Also scores the spike's
fp32 MDX23C outputs grouped the app's way (HATS_GROUP, default hh,ride,crash since 246d941; was hh,toms,ride,crash) so the "no worse than the spike" clause
compares like with like, and the inputs of the app's unsure rule (drum-split.ts) per part.
Run: SPIKE_DIR=~/sixam-spike python grade_slice1.py [tag]   (prints JSON lines, writes out/slice1_<tag>.json)
"""
import json, os, sys
import numpy as np
from grade_drumsplit import truths, rd, onsets, onset_fpr, level_at, leak, si_sdr, contrast, K
from common import SPIKE, SR

TAG = sys.argv[1] if len(sys.argv) > 1 else "app"
LOOPS = sys.argv[2].split(",") if len(sys.argv) > 2 else ["tgheer1", "tgheer2", "riesling1", "riesling2", "chardonnay1"]
BARS = {"kick": (0.90, -15), "claps": (0.80, -10), "hats": (0.70, -6)}


def lag(a, b, maxlag=2000):
    x, y = a.mean(1), b.mean(1); n = min(len(x), len(y)); x, y = x[:n], y[:n]
    F = np.fft.rfft(x, 2 * n); G = np.fft.rfft(y, 2 * n); r = np.fft.irfft(F * np.conj(G))
    r = np.concatenate([r[-maxlag:], r[:maxlag + 1]]); return int(np.argmax(r) - maxlag)


def env(x, frame=2048):
    n = len(x) // frame; e = (x[:n * frame] ** 2).sum(1).reshape(n, frame).sum(1); return e


def unsure_inputs(parts, drums):
    E = {k: env(v) for k, v in parts.items()}; tot = env(drums).sum()
    out = {}
    for p in parts:
        cos = {q: float(E[p] @ E[q] / np.sqrt((E[p] @ E[p]) * (E[q] @ E[q]) + 1e-30)) for q in parts if q != p and E[q].sum() > E[p].sum()}
        out[p] = {"energy_db": round(float(10 * np.log10(E[p].sum() / tot + 1e-12)), 1), "cos_louder": {q: round(c, 3) for q, c in cos.items()}}
    return out


def score(e, tgt, gs, tr_on):
    t = sum(gs[k] for k in tgt if k in gs); n = min(len(e), len(t)); e = e[:n]
    t_on = onsets(t); e_on = onsets(e); Fv, P, R = onset_fpr(e_on, t_on)
    hit = np.median(level_at(e, t_on)) if len(t_on) else 0.0
    e_aud = np.array([x for x, lv in zip(e_on, level_at(e, e_on)) if lv - hit > -15])
    Fa = onset_fpr(e_aud, t_on)[0] if len(e_aud) else 0.0
    return {"F": round(Fv, 3), "Faud": round(Fa, 3), "P": round(P, 3), "R": round(R, 3), "leak": round(leak(e, tgt, gs, K), 2),
            "sisdr": round(si_sdr(e, t[:n]), 2), "contrast": round(contrast(e, tgt, {**{k: v for k, v in tr_on.items() if k not in tgt}, "_target": t_on}), 1)}


def main():
    meta = json.load(open(os.path.join(SPIKE, "data", "loops.json"))); res = {}
    for loop in LOOPS:
        m = meta[loop]; tr, mix, drums_true, _ = truths(loop, m)
        d = os.path.join(SPIKE, "out", loop, "app", TAG)
        app = {p: rd(os.path.join(d, f"{p}.wav")) for p in ["drums", "kick", "claps", "hats", "rest"]}
        n = min(len(mix), len(app["drums"]))
        gs = {k: v[:n] for k, v in tr.items()}
        tr_on = {k: onsets(v) for k, v in gs.items() if k != "nondrum" and np.abs(v).max() > 1e-6}
        o = os.path.join(SPIKE, "out", loop, "A", "mdx23c")
        sp = {p: rd(os.path.join(o, f"{p}.wav"))[:n] for p in ["kick", "snare", "toms", "hh", "ride", "crash"]}
        spike = {"kick": sp["kick"], "claps": sp["snare"], "hats": sum(sp[k] for k in os.environ.get("HATS_GROUP", "hh,ride,crash").split(",")), "hh_only": sp["hh"]}
        spike_drums = rd(os.path.join(SPIKE, "out", loop, "htdemucs_drums.wav"))[:n]
        r = {"lag_app_drums_vs_truth": lag(app["drums"][:n], drums_true[:n]), "app_drums_vs_spike_drums_sisdr": round(si_sdr(app["drums"][:n], spike_drums), 1),
             "app_drums_vs_true_drums_sisdr": round(si_sdr(app["drums"][:n], drums_true[:n]), 1), "spike_drums_vs_true_drums_sisdr": round(si_sdr(spike_drums, drums_true[:n]), 1),
             "unsure_inputs": unsure_inputs({p: app[p][:n] for p in ["kick", "claps", "hats"]}, app["drums"][:n]), "parts": {}}
        ck = "kicksnare" in gs
        jobs = [("kicksnare", lambda P: P["kick"] + P["claps"], ["kicksnare"])] if ck else [("kick", lambda P: P["kick"], ["kick"]), ("claps", lambda P: P["claps"], ["snare"])]
        jobs += [("hats", lambda P: P["hats"], ["hihat", "shaker"]), ("hats:hihat-only", lambda P: P["hats"], ["hihat"])]
        if "perc_bright" in gs: jobs.append(("hats:bright-tops", lambda P: P["hats"], ["hihat", "shaker", "perc_bright"]))
        for name, pick, tgt in jobs:
            a = score(pick({k: v[:n] for k, v in app.items()}), tgt, gs, tr_on); s = score(pick(spike), tgt, gs, tr_on)
            bar = BARS.get(name)
            a["pass"] = bool(bar and a["F"] >= bar[0] and a["leak"] <= bar[1]) if bar else None
            s["pass"] = bool(bar and s["F"] >= bar[0] and s["leak"] <= bar[1]) if bar else None
            r["parts"][name] = {"app": a, "spike_grouped": s}
            print(loop, name, "app", a, "| spike", s, flush=True)
        res[loop] = r
        print(loop, {k: v for k, v in r.items() if k != "parts"}, flush=True)
    json.dump(res, open(os.path.join(SPIKE, "out", f"slice1_{TAG}.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
