# Arka plan ağaçları (ajan E): sedir (sugi), kara çam niwaki, Japon akçaağacı, karikomi çalılar, eğrelti.
# Kullanım:  nice -n 10 python3 arka_agaclar.py sedir_1 sedir_2 cam_1 ... [--onizleme] [--dogrula]
# Çıktı: /home/claude/bonsai-repo/bahce/assets/<ad>.glb  — nesneler: "trunk" (malzeme "bark"), "leaves" (malzeme "leaf").
import sys, math, random
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from agac_ortak import *

Z = Vector((0, 0, 1))
def V(x, y, z): return Vector((x, y, z))

# ------------------------------------------------------------------ SEDİR (sugi / Cryptomeria)
def sedir(name, H=14.0, seed=1, lean=(0.0, 0.0), wmax=1.9, start=.34):
    rnd = random.Random(seed)
    bark = mat_tex("bark", bark_texture("sedir", seed), rough=.92)
    leafm = mat_tex("leaf", leaf_atlas(name, "cedar", [(.15, .23, .09), (.28, .38, .15), (.42, .52, .21), (.58, .65, .30)], seed=seed + 10, leaf_px=10, core_base=.34), alpha_clip=True, double=False, rough=1.0)
    # gövde
    bm = bmesh.new(); segs = 16
    pts = [];
    for i in range(segs + 1):
        t = i / segs; z = -.15 + (H + .15) * t
        pts.append(V(lean[0] * t * t * H + .04 * math.sin(t * 7 + seed), lean[1] * t * t * H + .04 * math.cos(t * 5 + seed), z))
    R0 = .045 * H / 2 + .02
    radii = [R0 * (1 - i / segs) ** .85 + .025 for i in range(segs + 1)]
    ph = rnd.uniform(0, 6)
    def lobes(i, th):
        z = pts[i].z; f = math.exp(-max(z, 0) / .55)
        return 1 + f * (.55 + .3 * math.sin(5 * th + ph) + .12 * math.sin(9 * th))
    tube(bm, pts, radii, sides=8, uv_m=1.0, lobes=lobes, jitter=.03, seed=seed)
    def trunk_at(z):
        t = (z + .15) / (H + .15); return V(lean[0] * t * t * H, lean[1] * t * t * H, z)
    # kuru dal güdükleri (alt gövde)
    for k in range(4):
        z = rnd.uniform(2.0, H * start - .3); a = rnd.uniform(0, 6.28); d = V(math.cos(a), math.sin(a), .15)
        p0 = trunk_at(z); tube(bm, path_curve(p0, d, rnd.uniform(.3, .6), 2, gravity=.1, seed=k), [.045, .03, .012], sides=4, uv_m=.6, seed=k)
    # öbekler
    L = Leaves(); clumps = []
    z = H * start; ga = rnd.uniform(0, 6.28); n = 0
    while z < H - 1.3:
        hr = (z - H * start) / (H * (1 - start))
        w = wmax * (1 - hr) ** .8 + .45
        per = 3 if hr < .55 else 2
        for k in range(per):
            ga += 2.39996 + rnd.uniform(-.3, .3)
            d = w * rnd.uniform(.45, .6)
            c = trunk_at(z) + V(math.cos(ga) * d, math.sin(ga) * d, rnd.uniform(-.2, .2))
            sz = (w * rnd.uniform(.55, .7), w * rnd.uniform(.42, .52), .5 + .45 * (1 - hr) * rnd.uniform(.8, 1.1))
            clumps.append((c, sz, ga, hr))
            # dal
            p0 = trunk_at(z - .35); dd = (c - p0); dd.z = 0; dd.normalize(); dd.z = .35
            tube(bm, path_curve(p0, dd, (c - p0).length * .9, 2, gravity=.12, seed=n), [.07 * (1.2 - hr), .04, .015], sides=3, uv_m=.6, seed=n)
            n += 1
        z += rnd.uniform(.85, 1.05) * (1.1 - .3 * hr)
    # gövdeyi saran iç öbekler (doluluk)
    for zc in [H * start + 1.0 + 2.2 * i for i in range(int((H * (1 - start) - 2.5) / 2.2))]:
        hr = (zc - H * start) / (H * (1 - start)); w = (wmax * (1 - hr) ** .8 + .45) * .5
        clumps.append((trunk_at(zc), (w, w, .8), rnd.uniform(0, 6), hr))
    # tepe
    clumps.append((trunk_at(H - 1.0), (.5, .5, 1.15), 0, 1.0))
    allf = []
    for i, (c, sz, a, hr) in enumerate(clumps):
        fs = L.blob(c, sz, seg=8, rings=6, lump=.16, lump_f=1.1, flat_bottom=.25, droop=.12, seed=seed * 100 + i, rot=a, density=140)
        allf.append((fs, c, sz))
    for i, (fs, c, sz) in enumerate(allf):
        cnt = int(8 + 9 * (sz[0] + sz[1]))
        L.cards(fs, c, cnt, 1.5 if sz[0] > .6 else 1.1, seed=seed * 50 + i, out=.6, up_bias=.05, tilt=.5)
    trunk = mesh_obj("trunk", bm); trunk.data.materials.append(bark)
    leaves = L.build("leaves"); leaves.data.materials.append(leafm); leaves["core"] = L.core.name
    return trunk, leaves, (lambda p, n: .8 + .2 * min(1, Vector((p.x, p.y, 0)).length / 1.0))


def srgb2lin(c): return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)

# ------------------------------------------------------------------ KARA ÇAM niwaki
def cam(name, H=5.2, seed=3, sway=.9, limbs=5):
    rnd = random.Random(seed)
    bark = mat_tex("bark", bark_texture("cam", seed), rough=.95)
    leafm = mat_tex("leaf", leaf_atlas(name, "pine", [(.12, .20, .10), (.23, .34, .16), (.36, .47, .22), (.52, .60, .31)], seed=seed + 10, leaf_px=17, core_base=.45), alpha_clip=True, rough=1.0)
    bm = bmesh.new(); segs = 14; Ht = H * .82; ph = rnd.uniform(0, 6.28)
    pts = []
    for i in range(segs + 1):
        t = i / segs
        x = sway * (math.sin(t * 3.4 + ph) - math.sin(ph)) * (.35 + .65 * t) * .55
        y = .25 * sway * (math.sin(t * 2.3 + ph * .7) - math.sin(ph * .7))
        pts.append(V(x, y, -.12 + (Ht + .12) * t))
    R0 = .17
    radii = [R0 * (1 - i / segs) ** .8 + .035 for i in range(segs + 1)]
    lp = rnd.uniform(0, 6)
    def lobes(i, th):
        f = math.exp(-max(pts[i].z, 0) / .4); return 1 + f * (.5 + .3 * math.sin(4 * th + lp))
    tube(bm, pts, radii, sides=9, uv_m=.9, lobes=lobes, jitter=.04, seed=seed)
    L = Leaves(); pads = []
    ga = rnd.uniform(0, 6.28)
    for k in range(limbs):
        t = .4 + .48 * k / max(limbs - 1, 1) + rnd.uniform(-.04, .04); i = int(t * segs); p0 = pts[i].lerp(pts[i + 1], t * segs - i)
        ga += 2.2 + rnd.uniform(-.4, .4); Llen = (1.9 - 1.1 * t) * rnd.uniform(.85, 1.15)
        d = V(math.cos(ga), math.sin(ga), .05)
        lp_ = path_curve(p0, d, Llen, 5, bend=V(0, 0, .05), wobble=.25, seed=seed * 10 + k, gravity=.04)
        r0 = radii[i] * .55
        tube(bm, lp_, [r0 * (1 - j / 6) + .02 for j in range(6)], sides=5, uv_m=.6, seed=k)
        end = lp_[-1]
        # yan dalcıklar pad'in altında
        for j in range(2):
            a2 = ga + rnd.uniform(-1.2, 1.2); q = lp_[3]
            tube(bm, path_curve(q, V(math.cos(a2), math.sin(a2), .1), .5, 2, seed=k * 7 + j), [.035, .025, .012], sides=3, uv_m=.5, seed=j)
        pads.append((end + V(0, 0, .12), .75 + .55 * (1 - t), ga))
    # tepe
    pads.append((pts[-1] + V(0, 0, .15), .95, 0)); 
    tube(bm, [pts[-1], pts[-1] + V(.05, 0, .3)], [radii[-1], .02], sides=5, uv_m=.6)
    for k, (c, r, a) in enumerate(pads):
        balls = []
        nb = 5 if r > .8 else 4
        for b in range(nb):
            aa = a + b * 6.28 / nb + rnd.uniform(-.4, .4); dd = r * rnd.uniform(.25, .55) if b else 0
            cc = c + V(math.cos(aa) * dd, math.sin(aa) * dd, rnd.uniform(-.04, .08))
            balls.append((cc, r * rnd.uniform(.6, .8), (1.0, rnd.uniform(.8, 1.0), .3 if k < len(pads) - 1 else .45)))
        fs = L.meta(balls, c - V(0, 0, .1), res=.09, tris=330, blend=.5, density=120, name=f"pad{k:02d}")
        L.cards(fs, c - V(0, 0, .35), int(28 + 22 * r), .55, seed=seed * 30 + k, out=.55, up_bias=.3, tilt=.45, min_z=c.z - .15)
    trunk = mesh_obj("trunk", bm); trunk.data.materials.append(bark)
    leaves = L.build("leaves"); leaves.data.materials.append(leafm); leaves["core"] = L.core.name
    return trunk, leaves, None

# ------------------------------------------------------------------ JAPON AKÇAAĞACI
def akcaagac(name, H=4.8, seed=5, spread=1.0, n_limbs=4):
    rnd = random.Random(seed)
    bark = mat_tex("bark", bark_texture("akcaagac", seed), rough=.85)
    green = srgb2lin((.50, .66, .26))
    leafm = mat_tex("leaf", leaf_atlas(name, "maple", [(.4, .4, .4), (.6, .6, .6), (.76, .76, .76), (.9, .9, .9)], seed=seed + 10, leaf_px=13, neutral=True, core_base=.4), factor=green, alpha_clip=True, rough=1.0)
    bm = bmesh.new(); tips = []
    def branch(p, d, Lb, r, lvl, sd):
        segs = [4, 4, 3, 2][lvl]; sides = [8, 6, 4, 3][lvl]
        pts = path_curve(p, d, Lb, segs, bend=V(0, 0, [.0, -.02, -.03, 0][lvl]), wobble=[.08, .18, .25, .3][lvl], seed=sd)
        rr = [r * (1 - .55 * j / segs) for j in range(segs + 1)]
        tube(bm, pts, rr, sides=sides, uv_m=.7, seed=sd, jitter=.03 if lvl == 0 else 0, close_tip=True,
             lobes=(lambda i, th: 1 + math.exp(-max(pts[i].z, 0) / .3) * (.45 + .2 * math.sin(5 * th))) if lvl == 0 else None)
        if lvl == 3: tips.append((pts[-1], d)); return
        if lvl == 2: tips.append((pts[-1], d))
        nk = [n_limbs, 3, 3][lvl]
        for k in range(nk):
            if lvl == 0:
                a = k * 6.28 / nk + rnd.uniform(-.3, .3); el = rnd.uniform(.7, 1.0)
                nd = V(math.cos(a) * math.cos(el) * spread, math.sin(a) * math.cos(el) * spread, math.sin(el)); q = pts[-1]
                branch(q, nd, (H - 1.2) * rnd.uniform(.45, .55), r * .62, 1, sd * 3 + k)
            else:
                t = rnd.uniform(.45, 1.0); j = min(int(t * segs), segs - 1); q = pts[j].lerp(pts[j + 1], t * segs - j)
                a = math.atan2(d.y, d.x) + rnd.uniform(-1.1, 1.1); el = math.asin(max(-1, min(1, d.z))) + rnd.uniform(-.45, .1)
                nd = V(math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el))
                branch(q, nd, Lb * rnd.uniform(.45, .6), rr[j] * .6, lvl + 1, sd * 3 + k)
    branch(V(0, 0, -.1), V(.05, .02, 1), 1.25, .15, 0, seed)
    # yaprak öbekleri: 2. seviye dal uçlarında, katmanlı şemsiye
    L = Leaves(); clumps = []
    for (p, d) in tips:
        if p.z < 1.6: continue
        if any((p - c).length < .75 for c, _ in clumps): continue
        clumps.append((p + V(d.x * .15, d.y * .15, .08), rnd.uniform(.55, .85)))
    for k, (c, r) in enumerate(clumps):
        fs = L.blob(c, (r, r * rnd.uniform(.8, 1), r * .48), seg=9, rings=6, lump=.18, lump_f=1.3, flat_bottom=.45, droop=.15, seed=seed * 100 + k, rot=rnd.uniform(0, 6), density=170)
        L.cards(fs, c - V(0, 0, .15), int(14 + 22 * r), .8, seed=seed * 20 + k, out=.55, up_bias=.25, tilt=.5)
    trunk = mesh_obj("trunk", bm); trunk.data.materials.append(bark)
    leaves = L.build("leaves"); leaves.data.materials.append(leafm); leaves["core"] = L.core.name
    print("maple clumps", len(clumps), "tips", len(tips))
    return trunk, leaves, None

# ------------------------------------------------------------------ KARİKOMİ ÇALILAR
def cali(name, lobes, seed=7, kind="box"):
    rnd = random.Random(seed)
    if kind == "box":
        pal = [(.12, .21, .08), (.21, .33, .13), (.30, .43, .17), (.41, .53, .23)]; px = 7
    else:  # azalea
        pal = [(.13, .22, .08), (.23, .35, .13), (.34, .47, .18), (.46, .58, .25)]; px = 8
    leafm = mat_tex("leaf", leaf_atlas(name, "box" if kind == "box" else "azalea", pal, seed=seed + 10, leaf_px=px, core_base=.5, spray_density=1.4, twig="#4a3a2a"), alpha_clip=True, rough=1.0)
    L = Leaves(); balls = []; ctr = V(0, 0, 0)
    for (x, y, rx, ry, h) in lobes:
        balls.append((V(x, y, h * .4), 1.0, (rx, ry, h * .6)))
        balls.append((V(x + rx * .15, y - ry * .1, h * .6), .85, (rx * .75, ry * .75, h * .4)))
    fs = L.meta(balls, V(0, 0, .05), res=.05, tris=950, blend=.3, density=260, name="cali")
    # yumru yüzey (budanmış ama yapraklı) + tabanı yere oturt
    off = V(seed, seed * 2, 0)
    for v in set(v for f in fs for v in f.verts):
        n = v.normal; v.co += n * .045 * noise.noise(v.co * 4.5 + off) + n * .02 * noise.noise(v.co * 11 + off)
        if v.co.z < -.02: v.co.z = -.02
    c = V(sum(l[0] for l in lobes) / len(lobes), sum(l[1] for l in lobes) / len(lobes), .1)
    area = sum(f.calc_area() for f in fs)
    L.cards(fs, c, min(240, int(area * 34)), .2 if kind == "box" else .24, seed=seed, out=.5, up_bias=.3, tilt=.5, min_z=.12)
    leaves = L.build("leaves"); leaves.data.materials.append(leafm); leaves["core"] = L.core.name
    dz = -.03 - min(v.co.z for v in leaves.data.vertices)   # tabanı zemine göm (yüzmesin)
    for o in (leaves, L.core):
        for v in o.data.vertices: v.co.z += dz
    return None, leaves, None


# ------------------------------------------------------------------ EĞRELTİ (küçük öbek)
def fern_atlas(name, seed=21):
    """Eğrelti yaprağı (frond) atlası: 2 sprite (alt yarı), üst yarı düz yeşil (kullanılmıyor)."""
    random.seed(seed); SS = 2; W = 512 * SS
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, W // 2], fill=(84, 112, 48, 255))
    for k in range(2):
        x0 = k * W // 2; cx = x0 + W // 4; by = W - 8; top = W // 2 + 10
        d.line([(cx, by), (cx, top)], fill=(80, 100, 40, 255), width=5)
        n = 34
        for i in range(n):
            t = i / n; y = by - (by - top) * t; L = (W // 4 - 14) * math.sin(math.pi * (t * .9 + .08)) * (1 - .3 * t)
            g = .8 + .3 * t + random.uniform(-.06, .06)
            col = (int(70 * g), int(122 * g), int(42 * g), 255)
            for sgn in (-1, 1):
                ex = cx + sgn * L; ey = y - L * .35
                w = 12 + 12 * (1 - t)
                d.polygon([(cx, y - w * .4), (ex, ey), (cx, y + w * .6)], fill=col)
                for j in range(1, 5):
                    px = cx + sgn * L * j / 5; py = y - L * .35 * j / 5
                    d.ellipse([px - w * .6, py - w * .5, px + w * .6, py + w * .5], fill=col)
    img = img.resize((512, 512), Image.LANCZOS)
    a = np.array(img).astype(np.float32) / 255; al = a[..., 3]
    rgb = a[..., :3] / np.maximum(al[..., None], 1e-3); rgb = np.where(al[..., None] > .02, rgb, np.array([.27, .45, .16]))
    al = np.clip((al - .5) * 3 + .5, 0, 1)
    im = Image.fromarray((np.clip(np.concatenate([rgb, al[..., None]], -1), 0, 1) * 255).astype(np.uint8), "RGBA")
    im = im.quantize(64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert("RGBA")
    p = f"{TEX}/{name}_leaf.png"; im.save(p, optimize=True); return p

def egrelti(name, seed=21, n=16, R=.5):
    rnd = random.Random(seed)
    leafm = mat_tex("leaf", fern_atlas(name, seed), alpha_clip=True, rough=1.0)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.verify()
    for i in range(n):
        a = i * 2.39996 + rnd.uniform(-.2, .2); el = rnd.uniform(.95, 1.4); L = R * rnd.uniform(.8, 1.1); w = L * .45
        d = V(math.cos(a), math.sin(a), 0); side = V(-math.sin(a), math.cos(a), 0)
        segs = 4; sp = rnd.randint(0, 1)
        for side_sign in (1, -1):   # iki yüz (tek yüzlü malzeme, arka yüz ayrı)
            rows = []
            for j in range(segs + 1):
                t = j / segs
                p = d * (math.cos(el) * .15 * L) + d * (L * t * math.cos(el * .6)) + V(0, 0, L * (1.15 * math.sin(el) * t - .5 * t * t))
                rows.append((bm.verts.new(p - side * w / 2), bm.verts.new(p + side * w / 2), t))
            for j in range(segs):
                a0, b0, t0 = rows[j]; a1, b1, t1 = rows[j + 1]
                q = (a0, b0, b1, a1) if side_sign > 0 else (b0, a0, a1, b1)
                f = bm.faces.new(q); f.smooth = True
                u0 = .5 * sp
                uvs = {a0: (u0 + .01, t0 * .48), b0: (u0 + .49, t0 * .48), b1: (u0 + .49, t1 * .48), a1: (u0 + .01, t1 * .48)}
                for l in f.loops: l[uvl].uv = uvs[l.vert]
    leaves = mesh_obj("leaves", bm); leaves.data.materials.append(leafm)
    c = V(0, 0, -.25)
    set_custom_normals(leaves, lambda i, co, cn: ((co - c).normalized() + V(0, 0, .6)).normalized())
    ca = leaves.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(leaves.data.vertices):
        h = max(0, min(1, v.co.z / .5)); r_ = Vector((v.co.x, v.co.y, 0)).length / R; val = .5 + .5 * min(1, .4 * h + .7 * r_)
        ca.data[i].color = (val, val, val, 1)
    return None, leaves, None

# ------------------------------------------------------------------ ortak son işlem
def finish(name, trunk, leaves, extra=None, ao_dist=1.6, ao_base=.5, preview_views=((22, 35), (6, -20)), do_prev=True):
    if "core" in leaves:
        core = bpy.data.objects[leaves["core"]]
        vertex_ao(leaves, [core], dist=ao_dist, base=ao_base, extra=extra, seed=1)
        if trunk: vertex_ao(trunk, [core, trunk], dist=ao_dist * 1.5, base=.35, top_light=.05)
        bpy.data.objects.remove(core); del leaves["core"]
    objs = [o for o in (trunk, leaves) if o]
    print(name, "tris", [(o.name, tri_count(o)) for o in objs], "total", sum(tri_count(o) for o in objs))
    path = f"{ASSETS}/{name}.glb"; export(path, objs)
    if do_prev:  # ön izleme: arka yüzleri şeffaf yap (Three.js'teki tek yüzlü malzemeyi taklit eder; GLB'yi etkilemez)
        for m in bpy.data.materials:
            if m.name != "leaf" or not m.use_nodes: continue
            nt = m.node_tree; outn = nt.nodes.get("Material Output"); b = nt.nodes.get("Principled BSDF")
            g = nt.nodes.new("ShaderNodeNewGeometry"); tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
            nt.links.new(g.outputs["Backfacing"], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2])
            nt.links.new(mx.outputs[0], outn.inputs["Surface"])
        for k, (e, a) in enumerate(preview_views):
            preview(f"{PREV}/E_{name}_{k}.png", target=objs, samples=16, elev=e, azim=a)
    return path

BUILDERS = {
    "sedir_1": lambda: sedir("sedir_1", H=14.5, seed=1, lean=(.01, .005)),
    "sedir_2": lambda: sedir("sedir_2", H=12.0, seed=2, lean=(-.012, .008), wmax=1.7, start=.38),
    "cam_1": lambda: cam("cam_1", H=5.4, seed=3, sway=1.0, limbs=5),
    "cam_2": lambda: cam("cam_2", H=4.4, seed=11, sway=.7, limbs=4),
    "akcaagac_1": lambda: akcaagac("akcaagac_1", H=4.8, seed=5, spread=1.0, n_limbs=4),
    "akcaagac_2": lambda: akcaagac("akcaagac_2", H=5.0, seed=9, spread=1.1, n_limbs=3),
    "cali_1": lambda: cali("cali_1", [(0, 0, .72, .6, 1.0), (.5, .16, .5, .44, .72), (-.46, .2, .46, .4, .62)], seed=7, kind="box"),
    "egrelti": lambda: egrelti("egrelti", seed=21, n=18, R=.46),
    "cali_2": lambda: cali("cali_2", [(0, 0, .66, .58, 1.25), (.42, -.1, .5, .42, .85)], seed=8, kind="azalea"),
}

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    prev = "--onizleme" in sys.argv; ver = "--dogrula" in sys.argv
    for nm in args:
        reset(); out = BUILDERS[nm]()
        trunk, leaves, extra = out
        p = finish(nm, trunk, leaves, extra, do_prev=prev)
        if ver: verify(p)
