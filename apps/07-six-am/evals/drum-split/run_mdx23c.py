"""Step 2c: MDX23C DrumSep (python-audio-separator) on htdemucs drums (A) and true drum sum (U).
Writes out/<loop>/<src>/mdx23c/{kick,snare,toms,hh,ride,crash}.wav and timings."""
import os, json, time, glob, shutil, sys
from audio_separator.separator import Separator
from common import SPIKE, loops, loop_dir

# No ffmpeg on this Mac (and none allowed): skip the check and write with soundfile; WAV in/out only.
Separator.check_ffmpeg_installed = lambda self: None
sep = Separator(model_file_dir=os.path.join(SPIKE, "models", "mdx"), output_format="WAV",
                output_dir=os.path.join(SPIKE, "out", "_mdx_tmp"), normalization_threshold=1.0,
                use_autocast=False, use_soundfile=True, log_level=30)
sep.load_model("MDX23C-DrumSep-aufr33-jarredou.ckpt")
print("device", sep.torch_device)
times = {}
for name in loops():
    for src, path in [("A", os.path.join(SPIKE, "out", name, "htdemucs_drums.wav")), ("U", os.path.join(loop_dir(name), "drums_true.wav"))]:
        t = time.time(); files = sep.separate(path); times[f"{name}-{src}"] = round(time.time() - t, 2)
        dst = os.path.join(SPIKE, "out", name, src, "mdx23c"); os.makedirs(dst, exist_ok=True)
        for f in files:
            f = f if os.path.isabs(f) else os.path.join(SPIKE, "out", "_mdx_tmp", f)
            stem = os.path.basename(f).split("_(")[-1].split(")")[0].lower()
            shutil.move(f, os.path.join(dst, stem + ".wav"))
        print(name, src, times[f"{name}-{src}"], sorted(os.listdir(dst)), flush=True)
json.dump(times, open(os.path.join(SPIKE, "out", "mdx23c_times.json"), "w"))
