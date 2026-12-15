"""Phase 8 slice 1 grade (E15): constructed test loops for the unsure rule, written to
$SPIKE_DIR/data/<name>/mix.wav (never the repo): a real loop with one or more truth groups subtracted,
so a part is genuinely absent. `--register` adds them to data/loops.json so /dev/drums-apart can load
them (back the file up first; `--unregister` removes them again).
Run: SPIKE_DIR=~/sixam-spike python make_constructed.py [--register | --unregister]"""
import json, os, sys
import numpy as np, soundfile as sf
from common import SPIKE

CASES = {"tgheer1noclap": ("tgheer1", ["true_snare"]), "tgheer1nokick": ("tgheer1", ["true_kick"]),
         "riesling1nohats": ("riesling1", ["true_hats"]), "riesling1onlykick": ("riesling1", ["true_snare", "true_hats", "true_perc", "true_cymbals"])}


def rd(p):
    x, sr = sf.read(p, dtype="float64", always_2d=True); return np.repeat(x, 2, 1) if x.shape[1] == 1 else x


meta_p = os.path.join(SPIKE, "data", "loops.json"); m = json.load(open(meta_p))
if "--unregister" in sys.argv:
    for k in CASES: m.pop(k, None)
else:
    for name, (src, rm) in CASES.items():
        mix = rd(os.path.join(SPIKE, "data", src, "mix.wav"))
        for r in rm:
            x = rd(os.path.join(SPIKE, "data", src, f"{r}.wav")); mix[:len(x)] -= x[:len(mix)]
        os.makedirs(os.path.join(SPIKE, "data", name), exist_ok=True)
        sf.write(os.path.join(SPIKE, "data", name, "mix.wav"), mix.astype(np.float32), 44100, subtype="FLOAT")
        if "--register" in sys.argv: m[name] = {**m[src], "constructed_by": f"data-evals slice1: {src} minus {'+'.join(rm)}"}
if "--register" in sys.argv or "--unregister" in sys.argv: json.dump(m, open(meta_p, "w"), indent=1)
