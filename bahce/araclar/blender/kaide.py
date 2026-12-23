# Bonsai kaidesi (ajan A). Çıktı: kaide.glb (döküm taş tabla + kare ayak + kaide),
# kaide_b.glb (doğal kaba taş sütun + kesme tabla). Tabla üst yüzü TAM z=0.76; pivot taban ortası.
# Çalıştır: nice -n 10 python3 kaide.py [a|b]   (argümansız: ikisi)
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from tasci import *
import random, math

TOP = 0.76

def chip(obj, seed, n=4, depth=0.008):
    """Tablanın üst kenarında birkaç minik kırık: kenar köşelerini içe/aşağı it (üst yüz hiçbir yerde 0.76'yı aşmaz)."""
    rng = random.Random(seed)
    vs = [v for v in obj.data.vertices if abs(v.co.z - TOP) < 1e-5 and (abs(v.co.x) > 0.28 or abs(v.co.y) > 0.23)]
    for v in rng.sample(vs, min(n, len(vs))):
        x, y, z = v.co; l = math.hypot(x, y)
        v.co = (x - x / l * depth, y - y / l * depth, z - depth * 0.7)

def slab(name, seed, jit=0.004, th=0.07, w=0.016):
    s = box(name, 0.62, 0.52, TOP - th, TOP, cuts=2, jitter=jit, seed=seed, keep_top=True)
    chip(s, seed + 1)
    return soften(s, w=w, seg=3, ang=28)

def concrete(name, seed):
    return stone_mat(name, scale=2.2, light="#e3ddd2", mid="#cfc8bc", dark="#b5aea2", stain="#9a9b8a", stain_amt=0.55,
                     lichen=0.55, moss_top=1.0, moss_thr=0.42, top_zmax=0.3, moss_low=0.95, low_h=0.2, edge=0.25,
                     bump=0.3, seed=seed, streak=0.4, streak_col="#9c9c8e", lichen_col="#e8e5d6", lichen2_col="#c3c6a4")

def build_a():
    reset()
    s = slab("slab", 11)
    p = box("post", 0.32, 0.32, 0.10, TOP - 0.065, cuts=1, taper=0.95, jitter=0.003, seed=12); soften(p, w=0.012, seg=2)
    p.rotation_euler.z = math.radians(1.2)
    b = box("plinth", 0.45, 0.45, -0.03, 0.11, cuts=1, taper=0.92, jitter=0.005, seed=13); soften(b, w=0.016, seg=3)
    b.rotation_euler.z = math.radians(-2.0)
    for o in (p, b):
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.transform_apply(rotation=True); o.select_set(False)
    o = join([s, p, b], "kaide")
    o.data.materials.clear(); o.data.materials.append(concrete("kaide_proc", 1.0))
    return o

def build_b():
    reset()
    s = slab("slab", 21, jit=0.007, th=0.075, w=0.022)
    col = hull_rock("col", 44, 0.2, 0.175, 0.8, seed=22, jitter=0.2, zmin=0.04, zmax=TOP - 0.072, cz=0.38, flat_deg=7)
    soften(col, w=0.03, seg=3, ang=24)
    foot = hull_rock("foot", 30, 0.29, 0.25, 0.12, seed=23, jitter=0.2, zmin=-0.035, zmax=0.075, cz=0.02, flat_deg=7)
    soften(foot, w=0.025, seg=3, ang=24)
    s.data.materials.append(concrete("slab_proc", 2.0))
    nat = stone_mat("nat_proc", scale=3.2, light="#dcd5ca", mid="#c4bdb1", dark="#aaa397", stain="#8e9282", stain_amt=0.55, lichen_col="#e8e5d6", lichen2_col="#c3c6a4", streak=0.3, streak_col="#96968a",
                    lichen=0.45, moss_top=0.9, moss_thr=0.5, top_zmax=0.6, moss_low=0.9, low_h=0.25, edge=0.3, bump=0.35, seed=3.0)
    col.data.materials.append(nat); foot.data.materials.append(nat)
    o = join([s, col, foot], "kaide_b")
    return o

def run(which):
    o = build_a() if which == "a" else build_b()
    name = o.name
    print("tris", name, tris(o))
    finish(o, "stone", 1024, samples=12, normal=True)
    path = f"{ASSETS}/{name}.glb"
    export_glb(path, [o])
    preview(f"{PREV}/A_{name}.png", target=[o], samples=16, elev=24, azim=30, dist=2.6)
    verify(path)

if __name__ == "__main__":
    args = sys.argv[1:] or ["a", "b"]
    for w in args: run(w)
