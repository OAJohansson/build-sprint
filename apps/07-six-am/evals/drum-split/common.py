"""Shared helpers for the Phase 8 drum-split spike (scripts only; audio and models live in SPIKE_DIR)."""
import os
import numpy as np
import soundfile as sf

SPIKE = os.environ.get("SPIKE_DIR", os.path.expanduser("~/sixam-spike"))
MT = os.environ.get(
    "SIXAM_MT",
    "/Users/ante/Workplace/build-sprint/apps/07-six-am/Music files/sixam-multitracks",
)
SR = 44100
PARTS = ["kick", "snare", "hats", "cymbals", "perc"]  # truth groups
EVAL_PARTS = ["kick", "snare", "hats"]


def read(path):
    x, sr = sf.read(path, dtype="float32", always_2d=True)
    assert sr == SR, (path, sr)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, axis=1)
    return x  # [n, 2]


def write(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sf.write(path, x, SR, subtype="FLOAT")


def loop_dir(name):
    return os.path.join(SPIKE, "data", name)


def loops():
    d = os.path.join(SPIKE, "data")
    return sorted(n for n in os.listdir(d) if os.path.isdir(os.path.join(d, n)))
