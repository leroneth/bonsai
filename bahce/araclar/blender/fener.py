# Taş fenerler (ajan A).
#  fener_buyuk.glb  : kasuga-dōrō, ~1.45 m, giriş. Işık bölmesi merkezi z=0.955
#  fener_kucuk.glb  : kare oki-dōrō, ~0.58 m, ışık merkezi z=0.39
#  fener_kucuk_b.glb: üç ayaklı yukimi-dōrō, ~0.58 m, ışık merkezi z=0.39
# Her GLB: taş gövde (malzeme 'stone', pişmiş doku) + ayrı 'lampWin' paneller (kâğıt kafes dokusu).
# Çalıştır: nice -n 10 python3 fener.py [buyuk|kucuk|kucuk_b]
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from tasci import *
import math, random

def roof_mod(eave, lift, out):
    """eave: {halka_indeksi: ağırlık}. Köşelerde saçak ucu yukarı ve dışarı kıvrılır."""
    def mod(j, ang, t, r, z):
        w = eave.get(j, 0.0)
        if not w: return r, z
        c = min(t, 1 - t) * 2; f = (1 - c) ** 2
        return r * (1 + out * f * w), z + lift * f * w
    return mod

def corner_posts(name, sides, R, z0, z1, w, d, phase=0.0):
    bm = bmesh.new()
    for k in range(sides):
        a = phase + TAU * k / sides
        res = bmesh.ops.create_cube(bm, size=1.0)
        M = Matrix.Translation((math.cos(a) * R, math.sin(a) * R, (z0 + z1) / 2)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Diagonal((d, w, z1 - z0, 1))
        bmesh.ops.transform(bm, matrix=M, verts=res["verts"])
    return obj_from_bm(name, bm)

def knobs(name, sides, R, z, rad, phase=0.0, up=0.0):
    """Saçak köşelerindeki kıvrık uçlar (warabide): küçük yumru."""
    objs = []
    for k in range(sides):
        a = phase + TAU * k / sides
        o = lathe(f"{name}{k}", [(0, -rad * 0.6), (rad * 0.8, -rad * 0.4), (rad, 0.1 * rad), (rad * 0.7, rad * 0.7), (0, rad)], nround=6)
        o.location = (math.cos(a) * R, math.sin(a) * R, z + up); o.scale = (1, 1, 0.9)
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, scale=True); o.select_set(False)
        objs.append(o)
    return join(objs, name)

def tube(name, pts, rads, sides=6):
    bm = bmesh.new(); rings = []; P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        tng = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        ref = Vector((0, 0, 1)) if abs(tng.z) < 0.9 else Vector((1, 0, 0))
        u = tng.cross(ref).normalized(); v = tng.cross(u).normalized()
        rings.append([bm.verts.new(p + (u * math.cos(TAU * k / sides) + v * math.sin(TAU * k / sides)) * rads[i]) for k in range(sides)])
    for A, B in zip(rings, rings[1:]):
        for k in range(sides): bm.faces.new((A[k], A[(k + 1) % sides], B[(k + 1) % sides], B[k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm)

def granite(name, seed, moss=1.0):
    return stone_mat(name, scale=3.0, light="#e6e0d5", mid="#d0c9bd", dark="#b6afa3", stain="#949484", stain_amt=0.55, lichen_col="#e8e5d6", lichen2_col="#c3c6a4",
                     lichen=0.6, moss_top=moss, moss_thr=0.44, moss_low=0.8, low_h=0.12, edge=0.3, bump=0.4, seed=seed,
                     streak=0.45, streak_col="#929486")

# ------------------------------------------------------------------ büyük
def build_buyuk():
    reset(); parts = []; H6 = dict(sides=6, per=2, phase=math.radians(30))
    base = lathe("kiso", [(0, -0.03), (0.25, -0.03), (0.25, 0.075), (0.225, 0.095), (0.17, 0.115), (0.125, 0.13), (0, 0.13)], **H6)
    soften(base, 0.012, 2, 35); parts.append(base)
    shaft = lathe("sao", [(0, 0.12), (0.118, 0.12), (0.118, 0.148), (0.105, 0.17), (0.1, 0.38), (0.114, 0.392), (0.114, 0.418),
                          (0.103, 0.427), (0.114, 0.436), (0.114, 0.462), (0.1, 0.474), (0.095, 0.655), (0.105, 0.675),
                          (0.112, 0.712), (0, 0.712)], nround=14)
    soften(shaft, 0.006, 2, 35); parts.append(shaft)
    chu = lathe("chudai", [(0, 0.70), (0.11, 0.70), (0.15, 0.72), (0.215, 0.755), (0.24, 0.768), (0.24, 0.80), (0.21, 0.806), (0, 0.806)], **H6)
    soften(chu, 0.01, 2, 35); parts.append(chu)
    # ışık bölmesi: eşik + lento + köşe dikmeleri (taş), arada kâğıt paneller
    sill = lathe("sill", [(0, 0.80), (0.185, 0.80), (0.185, 0.835), (0, 0.835)], **H6); soften(sill, 0.008, 2, 35); parts.append(sill)
    lint = lathe("lint", [(0, 1.075), (0.19, 1.075), (0.19, 1.11), (0, 1.11)], **H6); soften(lint, 0.008, 2, 35); parts.append(lint)
    posts = corner_posts("posts", 6, 0.163, 0.83, 1.08, 0.048, 0.05, phase=math.radians(30)); soften(posts, 0.008, 2, 35); parts.append(posts)
    # çatı (kasa): içbükey üst yüz, köşelerde yukarı kıvrık saçak
    roof = lathe("kasa", [(0, 1.105), (0.2, 1.105), (0.3, 1.128), (0.35, 1.142), (0.356, 1.168), (0.335, 1.184), (0.27, 1.208),
                          (0.19, 1.246), (0.12, 1.283), (0.08, 1.298), (0, 1.298)], sides=6, per=4, phase=math.radians(30),
                 mod=roof_mod({2: 0.8, 3: 1.0, 4: 1.0, 5: 1.0, 6: 0.55, 7: 0.2}, 0.055, 0.07))
    soften(roof, 0.008, 2, 35); parts.append(roof)
    hoju = lathe("hoju", [(0, 1.29), (0.07, 1.29), (0.074, 1.302), (0.056, 1.314), (0.046, 1.326), (0.066, 1.342), (0.052, 1.352),
                          (0.06, 1.362), (0.073, 1.382), (0.07, 1.402), (0.054, 1.422), (0.03, 1.44), (0.01, 1.452), (0, 1.456)], nround=14)
    soften(hoju, 0.004, 2, 35); parts.append(hoju)
    o = join(parts, "fener_buyuk"); o.data.materials.clear(); o.data.materials.append(granite("fb_proc", 4.0))
    win = ring_panels("fener_buyuk_lampWin", 6, 0.152, 0.835, 1.075, phase=math.radians(30))
    win.data.materials.append(lampwin_mat(lattice_image("fb_lattice", nx=3, ny=4, size=256, bar=0.07, frame=0.07)))
    return o, win, (0.835 + 1.075) / 2, 1024

# ------------------------------------------------------------------ küçük (kare oki-dōrō)
def build_kucuk():
    reset(); parts = []; S4 = dict(sides=4, per=2, phase=math.radians(45)); q = math.sqrt(2)
    base = lathe("base", [(0, -0.015), (0.11 * q, -0.015), (0.11 * q, 0.035), (0.1 * q, 0.05), (0.07 * q, 0.06), (0, 0.06)], **S4)
    soften(base, 0.008, 2, 35); parts.append(base)
    ped = lathe("ped", [(0, 0.055), (0.072 * q, 0.055), (0.066 * q, 0.08), (0.062 * q, 0.235), (0.075 * q, 0.25), (0.1 * q, 0.272),
                        (0.106 * q, 0.282), (0.106 * q, 0.30), (0, 0.30)], **S4)
    soften(ped, 0.007, 2, 35); parts.append(ped)
    sill = lathe("sill", [(0, 0.298), (0.088 * q, 0.298), (0.088 * q, 0.312), (0, 0.312)], **S4); soften(sill, 0.004, 2, 35); parts.append(sill)
    lint = lathe("lint", [(0, 0.468), (0.092 * q, 0.468), (0.092 * q, 0.484), (0, 0.484)], **S4); soften(lint, 0.004, 2, 35); parts.append(lint)
    posts = corner_posts("posts", 4, 0.078 * q, 0.31, 0.47, 0.03, 0.03, phase=math.radians(45)); soften(posts, 0.005, 2, 35); parts.append(posts)
    roof = lathe("roof", [(0, 0.48), (0.1 * q, 0.48), (0.145 * q, 0.492), (0.155 * q, 0.5), (0.156 * q, 0.514), (0.14 * q, 0.522),
                          (0.095 * q, 0.536), (0.05 * q, 0.548), (0, 0.548)], sides=4, per=4, phase=math.radians(45),
                 mod=roof_mod({2: 0.8, 3: 1.0, 4: 1.0, 5: 0.7, 6: 0.25}, 0.018, 0.05))
    soften(roof, 0.005, 2, 35); parts.append(roof)
    hoju = lathe("hoju", [(0, 0.544), (0.032, 0.544), (0.024, 0.552), (0.033, 0.562), (0.03, 0.572), (0.014, 0.58), (0, 0.583)], nround=10)
    soften(hoju, 0, wn=True); parts.append(hoju)
    o = join(parts, "fener_kucuk"); o.data.materials.clear(); o.data.materials.append(granite("fk_proc", 5.0, moss=0.75))
    win = ring_panels("fener_kucuk_lampWin", 4, 0.068 * q, 0.312, 0.468, phase=math.radians(45))
    win.data.materials.append(lampwin_mat(lattice_image("fk_lattice", nx=3, ny=3, size=128, bar=0.09, frame=0.08)))
    return o, win, (0.312 + 0.468) / 2, 512

# ------------------------------------------------------------------ küçük b (yukimi, üç ayak)
def build_kucuk_b():
    reset(); parts = []; H6 = dict(sides=6, per=2, phase=math.radians(30))
    legs = []
    for k in range(3):
        a = math.radians(90 + 120 * k)
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = [d * 0.07 + Vector((0, 0, 0.275)), d * 0.095 + Vector((0, 0, 0.2)), d * 0.12 + Vector((0, 0, 0.1)), d * 0.13 + Vector((0, 0, 0.0)), d * 0.13 + Vector((0, 0, -0.015))]
        legs.append(tube(f"leg{k}", pts, [0.026, 0.023, 0.022, 0.027, 0.027], sides=6))
    lg = join(legs, "legs"); soften(lg, 0, wn=True); parts.append(lg)
    plat = lathe("plat", [(0, 0.262), (0.1, 0.262), (0.13, 0.28), (0.135, 0.30), (0.12, 0.31), (0, 0.31)], **H6); soften(plat, 0.007, 2, 35); parts.append(plat)
    sill = lathe("sill", [(0, 0.305), (0.108, 0.305), (0.108, 0.318), (0, 0.318)], **H6); soften(sill, 0.004, 2, 35); parts.append(sill)
    lint = lathe("lint", [(0, 0.462), (0.112, 0.462), (0.112, 0.476), (0, 0.476)], **H6); soften(lint, 0.004, 2, 35); parts.append(lint)
    posts = corner_posts("posts", 6, 0.098, 0.315, 0.465, 0.03, 0.03, phase=math.radians(30)); soften(posts, 0.004, 2, 35); parts.append(posts)
    # geniş, kalın, yumuşak kubbe çatı (kar seyretme feneri)
    roof = lathe("roof", [(0, 0.472), (0.12, 0.472), (0.19, 0.484), (0.215, 0.492), (0.218, 0.508), (0.2, 0.518), (0.15, 0.532),
                          (0.1, 0.548), (0.055, 0.558), (0, 0.56)], sides=6, per=4, phase=math.radians(30),
                 mod=roof_mod({2: 0.7, 3: 1.0, 4: 1.0, 5: 0.7, 6: 0.2}, 0.016, 0.04))
    soften(roof, 0.006, 2, 35); parts.append(roof)
    hoju = lathe("hoju", [(0, 0.555), (0.03, 0.555), (0.022, 0.562), (0.03, 0.57), (0.026, 0.578), (0.01, 0.584), (0, 0.586)], nround=10)
    soften(hoju, 0, wn=True); parts.append(hoju)
    o = join(parts, "fener_kucuk_b"); o.data.materials.clear(); o.data.materials.append(granite("fkb_proc", 6.0, moss=0.75))
    win = ring_panels("fener_kucuk_b_lampWin", 6, 0.094, 0.318, 0.462, phase=math.radians(30))
    win.data.materials.append(lampwin_mat(lattice_image("fkb_lattice", nx=2, ny=3, size=128, bar=0.1, frame=0.09)))
    return o, win, (0.318 + 0.462) / 2, 512

BUILD = {"buyuk": build_buyuk, "kucuk": build_kucuk, "kucuk_b": build_kucuk_b}

def run(which):
    o, win, lc, size = BUILD[which]()
    name = o.name
    print("tris", name, tris(o), "+ win", tris(win), "light center", lc)
    finish(o, "stone", size, samples=12, normal=(size >= 1024))
    path = f"{ASSETS}/{name}.glb"
    export_glb(path, [o, win])
    h = 1.45 if which == "buyuk" else 0.58
    preview(f"{PREV}/A_{name}.png", target=[o], samples=16, elev=16, azim=30, dist=h * 2.1)
    verify(path)

if __name__ == "__main__":
    for w in (sys.argv[1:] or list(BUILD)): run(w)
