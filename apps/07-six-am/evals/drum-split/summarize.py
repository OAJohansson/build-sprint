"""Step 3b: per-loop table and means per model/source/part from out/metrics.csv (markdown to stdout)."""
import os, csv
from collections import defaultdict
import numpy as np
from common import SPIKE

rows = list(csv.DictReader(open(os.path.join(SPIKE, "out", "metrics.csv"))))
agg = defaultdict(list)
for r in rows:
    agg[(r["src"], r["model"], r["part"])].append(r)
print("| src | model | part | n | SI-SDR dB | leak dB | onset F |\n|---|---|---|---|---|---|---|")
for (src, model, part), rs in sorted(agg.items()):
    s = np.mean([float(r["sisdr"]) for r in rs]); l = np.mean([float(r["leak"]) for r in rs])
    o = [float(r["onsetF"]) for r in rs if r["onsetF"] != ""]
    print(f"| {src} | {model} | {part} | {len(rs)} | {s:.1f} | {l:.1f} | {np.mean(o):.2f} |" if o else f"| {src} | {model} | {part} | {len(rs)} | {s:.1f} | {l:.1f} | |")
print("\n| loop | src | model | part | SI-SDR | leak | onset F |\n|---|---|---|---|---|---|---|")
for r in rows:
    print(f"| {r['loop']} | {r['src']} | {r['model']} | {r['part']} | {float(r['sisdr']):.1f} | {float(r['leak']):.1f} | {r['onsetF']} |")
