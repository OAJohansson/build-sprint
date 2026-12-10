"""Tables + pass/fail from out/grade.csv. Bars (proposed by the grader, set before the full run):
kick F >= 0.90 and leak <= -15 dB; clap/snare F >= 0.80 and leak <= -10 dB;
top (hats & shakers, what Make's hats row holds) F >= 0.70 and leak <= -6 dB. Pipeline A only."""
import csv, os, sys
from common import SPIKE
BARS = {"kick": (0.90, -15), "clap/snare": (0.80, -10), "top": (0.70, -6)}
rows = list(csv.DictReader(open(os.path.join(SPIKE, "out", "grade.csv"))))
src = sys.argv[1] if len(sys.argv) > 1 else "A"
loops = ["tgheer1", "tgheer2", "riesling1", "riesling2", "chardonnay1"]
def get(loop, model, part):
    for r in rows:
        if r["loop"] == loop and r["src"] == src and r["model"] == model and r["part"] == part: return r
for model in ["timbrica", "mdx23c", "bands"]:
    print(f"\n## {model} ({src})  F(Faud) / leak / leak0 / SI-SDR / contrast  [P,R]")
    parts = sorted({r["part"] for r in rows if r["model"] == model and r["src"] == src}, key=lambda p: (p.startswith("top"), p))
    for p in parts:
        cells = []
        for l in loops:
            r = get(l, model, p)
            if not r: cells.append("-"); continue
            bar = BARS.get("top" if p.split(":")[-1] == "hats+shakers" and p.split(":")[0] == "top" else p)
            ok = ""
            if bar: ok = (" PASS" if float(r["F"]) >= bar[0] and float(r["leak"]) <= bar[1] else " fail") + ("/aud PASS" if float(r["Faud"]) >= bar[0] and float(r["leak"]) <= bar[1] else "/aud fail")
            cells.append(f"{float(r['F']):.2f}({float(r['Faud']):.2f})/{float(r['leak']):.1f}/{float(r['leak0']):.1f}/{float(r['sisdr']):.1f}/{r['contrast']} [{float(r['P']):.2f},{float(r['R']):.2f}]{ok}")
        print(f"{p:24s} | " + " | ".join(cells))
