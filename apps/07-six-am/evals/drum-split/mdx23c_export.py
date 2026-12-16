"""Step 4b: MDX23C DrumSep -> ONNX with STFT/iSTFT cut out (input = complex-as-channels spectrogram).
Checks: export succeeds, ORT CPU output matches torch, op types (WebGPU concerns), size, CPU timing."""
import os, time, collections
import numpy as np, torch, yaml, onnx, onnxruntime as ort
from ml_collections import ConfigDict
from audio_separator.separator.uvr_lib_v5.tfc_tdf_v3 import TFC_TDF_net
from common import SPIKE

mdir = os.path.join(SPIKE, "models", "mdx")
cfg = ConfigDict(yaml.load(open(os.path.join(mdir, "config_drumsep_mdx23c.yaml")), Loader=yaml.FullLoader))
net = TFC_TDF_net(cfg, "cpu")
net.load_state_dict(torch.load(os.path.join(mdir, "MDX23C-DrumSep-aufr33-jarredou.ckpt"), map_location="cpu"))
net.eval()


class Core(torch.nn.Module):
    """forward() minus self.stft / self.stft.inverse: [1, 4, 1024, 256] -> [1, 6, 4, 1024, 256]."""
    def __init__(self, n):
        super().__init__(); self.n = n

    def forward(self, x):
        n = self.n
        mix = x = n.cac2cws(x)
        first = x = n.first_conv(x)
        x = x.transpose(-1, -2)
        enc = []
        for b in n.encoder_blocks:
            x = b.tfc_tdf(x); enc.append(x); x = b.downscale(x)
        x = n.bottleneck_block(x)
        for b in n.decoder_blocks:
            x = b.upscale(x); x = torch.cat([x, enc.pop()], 1); x = b.tfc_tdf(x)
        x = x.transpose(-1, -2) * first
        x = n.final_conv(torch.cat([mix, x], 1))
        x = n.cws2cac(x)
        b_, c, f, t = x.shape
        return x.reshape(b_, n.num_target_instruments, -1, f, t)


core = Core(net).eval()
dummy = torch.randn(1, 4, cfg.audio.dim_f, cfg.audio.dim_t)
path = os.path.join(mdir, "mdx23c_drumsep_core.onnx")
t = time.time()
torch.onnx.export(core, dummy, path, input_names=["spec"], output_names=["out"], opset_version=17, dynamo=False)
print("export s", round(time.time() - t, 1), "size MB", round(os.path.getsize(path) / 1e6, 1))
m = onnx.load(path)
print("ops", dict(collections.Counter(n.op_type for n in m.graph.node)))
s = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
with torch.no_grad():
    ref = core(dummy).numpy()
t = time.time(); out = s.run(None, {"spec": dummy.numpy()})[0]; dt = time.time() - t
print("max abs diff vs torch", float(np.abs(out - ref).max()), "ORT CPU s per chunk", round(dt, 2))
chunk_s = cfg.audio.chunk_size / 44100
print("chunk seconds", round(chunk_s, 2), "-> chunks per 30 s (no overlap)", int(np.ceil(30 / chunk_s)))
t = time.time()
with torch.no_grad():
    for _ in range(3):
        net(torch.randn(1, 2, cfg.audio.chunk_size))
print("torch CPU s per chunk", round((time.time() - t) / 3, 2))
