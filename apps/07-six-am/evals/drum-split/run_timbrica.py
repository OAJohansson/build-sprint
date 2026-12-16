"""Step 2b: Timbrica on (a) htdemucs drums and (b) true drum sum, both Wiener modes. Writes out/<loop>/<src>/timbrica-<mode>/*.wav."""
import os, json, sys
from common import SPIKE, read, write, loops, loop_dir
from timbrica import separate

times = {}
for name in loops():
    for src, path in [("A", os.path.join(SPIKE, "out", name, "htdemucs_drums.wav")), ("U", os.path.join(loop_dir(name), "drums_true.wav"))]:
        x = read(path)
        for mode in ["wiener", "mask"]:
            out, net_s = separate(x, mode)
            times.setdefault(name, []).append(round(net_s, 2))
            for k, v in out.items():
                write(os.path.join(SPIKE, "out", name, src, f"timbrica-{mode}", f"{k}.wav"), v)
        print(name, src, times[name][-2:], flush=True)
json.dump(times, open(os.path.join(SPIKE, "out", "timbrica_times.json"), "w"))
