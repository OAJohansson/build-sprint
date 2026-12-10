"""Step 5: 2-bar listening clips (bars 5-6) of every Pipeline A output for two loops, peak-normalised to -1 dBFS.
Also times Timbrica end to end (STFT + 3 nets + iSTFT) on one 30 s drum stem."""
import os, json, time
import numpy as np, soundfile as sf
from common import SPIKE, SR, read, loop_dir
from timbrica import separate

meta = json.load(open(os.path.join(SPIKE, "data", "loops.json")))
for name in ["tgheer1", "riesling1"]:
    bar = 60 / meta[name]["bpm"] * 4 * SR
    a, b = int(4 * bar), int(6 * bar)
    o = os.path.join(SPIKE, "out", name)
    files = {
        "00_mix": os.path.join(loop_dir(name), "mix.wav"),
        "01_htdemucs_drums": os.path.join(o, "htdemucs_drums.wav"),
        "10_true_kick": os.path.join(loop_dir(name), "true_kick.wav"),
        "11_true_clapsnare": os.path.join(loop_dir(name), "true_snare.wav"),
        "12_true_hats": os.path.join(loop_dir(name), "true_hats.wav"),
        "13_true_perc": os.path.join(loop_dir(name), "true_perc.wav"),
        "20_timbrica_kick": os.path.join(o, "A", "timbrica-wiener", "kick.wav"),
        "21_timbrica_clapsnare": os.path.join(o, "A", "timbrica-wiener", "snare.wav"),
        "22_timbrica_hats_hpss": os.path.join(o, "A", "timbrica-wiener", "hats_hpss.wav"),
        "23_timbrica_hats_hp": os.path.join(o, "A", "timbrica-wiener", "hats_hp.wav"),
        "24_timbrica_rest": os.path.join(o, "A", "timbrica-wiener", "rest.wav"),
        "30_mdx23c_kick": os.path.join(o, "A", "mdx23c", "kick.wav"),
        "31_mdx23c_snare": os.path.join(o, "A", "mdx23c", "snare.wav"),
        "32_mdx23c_hh": os.path.join(o, "A", "mdx23c", "hh.wav"),
        "33_mdx23c_crash": os.path.join(o, "A", "mdx23c", "crash.wav"),
        "34_mdx23c_ride": os.path.join(o, "A", "mdx23c", "ride.wav"),
        "35_mdx23c_toms": os.path.join(o, "A", "mdx23c", "toms.wav"),
    }
    d = os.path.join(SPIKE, "clips", name); os.makedirs(d, exist_ok=True)
    for k, p in files.items():
        x = read(p)[a:b]
        pk = np.abs(x).max()
        sf.write(os.path.join(d, k + ".wav"), x * (0.89 / pk if pk > 1e-6 else 1), SR, subtype="PCM_16")
    print(d, len(files), "clips")

x = read(os.path.join(SPIKE, "out", "riesling1", "htdemucs_drums.wav"))
ts = []
for _ in range(3):
    t = time.time(); _, net = separate(x); ts.append((time.time() - t, net))
print("timbrica 30.7 s loop: total s", [round(a, 2) for a, _ in ts], "nets s", [round(b, 2) for _, b in ts])
