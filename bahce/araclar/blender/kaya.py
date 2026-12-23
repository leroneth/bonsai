# Kenar kayaları / iri taşlar (ajan A). kaya_1..kaya_4.glb, 0.3-0.9 m, üstleri yosunlu, duvar dibi bordürü için.
# Tiny Glade iri yüzlü kaya: dışbükey zarf + açı sınırlı yumuşak pah. Pivot taban ortası, taban ~5 cm gömülü.
# Çalıştır: nice -n 10 python3 kaya.py [1..4]
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from tasci import *
import math

#       rx,   ry,   rz,   cz,    nokta, tohum, pah
SPEC = {1: (0.47, 0.34, 0.5, 0.0, 48, 201, 0.06),    # ~0.9 x 0.65 x 0.45 iri
        2: (0.33, 0.27, 0.38, 0.0, 44, 202, 0.045),    # ~0.62 x 0.5 x 0.33
        3: (0.2, 0.17, 0.24, 0.0, 40, 203, 0.03),      # ~0.38 x 0.32 x 0.2 küçük
        4: (0.45, 0.23, 0.28, -0.02, 44, 204, 0.045)}  # uzun yassı bordür taşı

def build(i):
    reset(); rx, ry, rz, cz, n, seed, bw = SPEC[i]
    o = hull_rock(f"kaya_{i}", n, rx, ry, rz, seed=seed, jitter=0.16, zmin=-0.05, zmax=cz + rz * 0.82, cz=cz, flat_deg=9)
    # pivotu taban ortasına al (xy sınır kutusu merkezi)
    xs = [v.co.x for v in o.data.vertices]; ys = [v.co.y for v in o.data.vertices]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    for v in o.data.vertices: v.co.x -= cx; v.co.y -= cy
    soften(o, bw, 3, 20)
    m = stone_mat(f"kaya{i}_proc", scale=2.4, light="#c2bbb0", mid="#a69f94", dark="#8a8379", stain="#7b7f6e", stain_amt=0.5,
                  lichen=0.45, lichen_col="#dcd9c4", lichen2_col="#b0b48c", moss_top=1.0, moss_thr=0.45, moss_low=0.7,
                  low_h=0.08, edge=0.3, bump=0.35, seed=seed * 0.01, streak=0.35, streak_col="#86887a")
    o.data.materials.append(m)
    return o

def run(i):
    o = build(i); name = o.name
    print("tris", name, tris(o))
    finish(o, "stone", 512, samples=10, normal=False)
    path = f"{ASSETS}/{name}.glb"; export_glb(path, [o])
    preview(f"{PREV}/A_{name}.png", target=[o], samples=12, elev=22, azim=30, dist=2.6 * max(SPEC[i][:3]) * 2, res=(320, 240))
    verify(path)

if __name__ == "__main__":
    for a in (sys.argv[1:] or [str(k) for k in SPEC]): run(int(a))
