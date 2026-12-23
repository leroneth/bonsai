# Basamak taşları (tobi-ishi), ajan A. tas_1..tas_6.glb
# Yarıçap 0.24-0.30, oval/yuvarlak doğal yassı taş; üst yüz ~z=0.08, taban ~z=-0.03; pivot taban ortası.
# Koyu gri-kahve (#6e6862 civarı), üstü yürümekten açılmış. Her biri 256 doku. ≤400 üçgen.
# Çalıştır: nice -n 10 python3 tas.py [1..6]
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from tasci import *
import math, random

#        yarıçap, oval, dönüş(derece), tohum, ton kayması
SPEC = {1: (0.27, 0.86, 10, 101, 0.0), 2: (0.25, 0.78, -25, 102, 0.03), 3: (0.30, 0.82, 40, 103, -0.02),
        4: (0.24, 0.95, 0, 104, 0.01), 5: (0.28, 0.74, 70, 105, 0.0), 6: (0.26, 0.9, -60, 106, -0.03)}

PROF = [(0, -0.03), (0.8, -0.03), (0.95, 0.012), (1.0, 0.045), (0.96, 0.067), (0.86, 0.078), (0.5, 0.082), (0, 0.08)]

def build(i):
    reset(); R, ov, rot, seed, tone = SPEC[i]; rng = random.Random(seed)
    amp = [(k, rng.uniform(0.02, 0.06) / (k * 0.5), rng.uniform(0, TAU)) for k in (2, 3, 4, 5)]
    flat = rng.uniform(0, TAU)
    def rad(a):
        r = 1 + sum(A * math.sin(k * a + p) for k, A, p in amp)
        d = math.cos(a - flat)   # bir yan biraz düzleşmiş (kırık yüz)
        if d > 0.8: r -= (d - 0.8) * 0.35
        return r
    def mod(j, a, t, r, z):
        rr = r * rad(a)
        if j in (5, 6): z += 0.004 * math.sin(3 * a + seed) + 0.003 * math.cos(5 * a)
        return rr, z
    o = lathe(f"tas_{i}", PROF, nround=20, mod=mod, phase=rng.uniform(0, 1))
    o.scale = (R, R * ov, 1.0); o.rotation_euler.z = math.radians(rot)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(rotation=True, scale=True); o.select_set(False)
    soften(o, 0, wn=False)
    sh = lambda h: "#%02x%02x%02x" % tuple(max(0, min(255, int(int(h[k:k + 2], 16) * (1 + tone)))) for k in (1, 3, 5))
    m = stone_mat(f"tas{i}_proc", scale=4.5, light=sh("#857f79"), mid=sh("#6f6a64"), dark=sh("#5c5853"), stain="#5c5650",
                  stain_amt=0.4, lichen=0.1, lichen_col="#a8a596", lichen2_col="#8d8f7a", moss_top=0.25, moss_thr=0.64,
                  top_zmax=0.07, moss_low=0.4, low_h=0.05, low_z0=0.0, moss_dark="#4c5a28", moss_bright="#7f8c3e",
                  edge=0.35, up_col=sh("#958f88"), up_amt=0.4, bump=0.3, seed=seed * 0.01)
    o.data.materials.append(m)
    return o

def run(i):
    o = build(i); name = o.name
    print("tris", name, tris(o))
    finish(o, "stone", 256, samples=10, normal=False, uv_angle=70, margin=0.02)
    path = f"{ASSETS}/{name}.glb"; export_glb(path, [o])
    preview(f"{PREV}/A_{name}.png", target=[o], samples=12, elev=40, azim=20, dist=1.5, res=(320, 240))
    verify(path)

if __name__ == "__main__":
    for a in (sys.argv[1:] or [str(k) for k in SPEC]): run(int(a))
