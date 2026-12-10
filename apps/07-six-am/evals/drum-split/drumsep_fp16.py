"""Phase 8 WebGPU gate: MDX23C DrumSep core ONNX -> fp16 (no onnxconverter-common; hand conversion).
Every float initializer and Constant becomes float16; a Cast to fp16 after the input and a Cast to
fp32 before the output keep the I/O float32, so the JS side is the same for both models."""
import os, sys
import numpy as np, onnx
from onnx import helper, numpy_helper, TensorProto
from common import SPIKE

src = os.path.join(SPIKE, "models", "mdx", "mdx23c_drumsep_core.onnx")
dst = os.path.join(SPIKE, "models", "mdx", "mdx23c_drumsep_core_fp16.onnx")
m = onnx.load(src)
g = m.graph
for i, init in enumerate(g.initializer):
    if init.data_type == TensorProto.FLOAT:
        g.initializer[i].CopyFrom(numpy_helper.from_array(numpy_helper.to_array(init).astype(np.float16), init.name))
for n in g.node:
    if n.op_type == "Constant":
        for a in n.attribute:
            if a.name == "value" and a.t.data_type == TensorProto.FLOAT:
                a.t.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(a.t).astype(np.float16), a.t.name))
    if n.op_type == "Cast":
        for a in n.attribute:
            if a.name == "to" and a.i == TensorProto.FLOAT:
                a.i = TensorProto.FLOAT16
inp, out = g.input[0].name, g.output[0].name
for n in g.node:
    n.input[:] = [inp + "_h" if x == inp else x for x in n.input]
    n.output[:] = [out + "_h" if x == out else x for x in n.output]
g.node.insert(0, helper.make_node("Cast", [inp], [inp + "_h"], to=TensorProto.FLOAT16))
g.node.append(helper.make_node("Cast", [out + "_h"], [out], to=TensorProto.FLOAT))
del g.value_info[:]
onnx.checker.check_model(m)
onnx.save(m, dst)
print("fp16 size MB", round(os.path.getsize(dst) / 1e6, 1), "fp32 size MB", round(os.path.getsize(src) / 1e6, 1))
