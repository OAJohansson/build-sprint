"""Phase 8 slice 2 grade (E7 helper): how much of each "other" stem the app's htdemucs keeps in its "other" part
(FIR fit, lags +-1 ms). E7's bars count only stems kept within 3 dB. Run: SPIKE_DIR=~/sixam-spike python grade_slice2_inother.py"""
import glob, json, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from grade_drumsplit import DIRS, exact_start, rd, fir_parts, flat
from grade_slice2 import role
from common import SPIKE, MT
meta=json.load(open(f"{SPIKE}/data/loops.json")); res={}
for loop in ["tgheer1","tgheer2","riesling1","riesling2","chardonnay1"]:
    m=meta[loop]; a,n=exact_start(loop,m); g=m["gain"]; o=rd(f"{SPIKE}/out/{loop}/app/s2/other.wav"); n=min(n,len(o))
    stems={}; src={}
    for dd in DIRS[m["song"]]:
        for p in sorted(glob.glob(os.path.join(MT,dd,"*.wav"))):
            x=rd(p,a,a+n)
            if len(x)==0: continue
            x=np.pad(x,((0,n-len(x)),(0,0)))*g; nm=os.path.basename(p)[:-4]; r=role(m["song"],nm+".wav",x)
            if r=="other":
                if 10*np.log10((x**2).mean()+1e-20)>-50: stems[nm]=x
            else: src[r]=src.get(r,0)+x
    P=fir_parts(o[:n],{**stems,**src},44)
    res[loop]={s: round(float(10*np.log10(float(flat(P[s])@flat(P[s]))/float(flat(x)@flat(x)))),1) for s,x in stems.items()}
    print(loop,res[loop],flush=True)
json.dump(res,open(f"{SPIKE}/out/slice2_inother.json","w"))
