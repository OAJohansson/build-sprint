"""Step 2a: mix -> htdemucs (python demucs, same model as the app's ONNX) -> out/<loop>/htdemucs_drums.wav."""
import os, time, json
import numpy as np, torch
from demucs.pretrained import get_model
from demucs.apply import apply_model
from common import SPIKE, read, write, loops, loop_dir

model = get_model("htdemucs"); model.eval()
times = {}
for name in loops():
    x = read(os.path.join(loop_dir(name), "mix.wav"))
    wav = torch.from_numpy(x.T.copy())[None]
    t = time.time()
    with torch.no_grad():
        out = apply_model(model, wav, shifts=0, split=True, overlap=0.25, progress=False, device="cpu")[0]
    times[name] = round(time.time() - t, 2)
    i = model.sources.index("drums")
    write(os.path.join(SPIKE, "out", name, "htdemucs_drums.wav"), out[i].numpy().T)
    print(name, times[name], "s")
json.dump(times, open(os.path.join(SPIKE, "out", "htdemucs_times.json"), "w"))
