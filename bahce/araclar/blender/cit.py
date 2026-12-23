# cit.glb — 2.0 m bambu çit parçası (X boyunca uç uca dikişsiz), yükseklik 1.65 (kenninji-gaki / yotsume karışımı)
# Malzemeler: bamboo, rope (ikisi aynı pişmiş dokuyu paylaşır). Çalıştır: nice -n 10 python3 cit.py
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from yapi_ortak import *

L = 2.0; H = 1.65
NP = 25; PSP = L / NP            # dikey sırık aralığı 0.08 (uç uca hizalı)
POLE_TOP = 1.60
P_NODE = 0.36                    # boğum aralığı
RAILS = (0.36, 0.86, 1.34)       # yatay kuşaklar
RAIL_P = 0.4                     # kuşaklarda boğum aralığı (2.0'ı tam böler)
TIES_X = (-0.75, -0.25, 0.25, 0.75)


def mat_bamboo():
    m = principled("bamboo")
    pz = attr_node(m, "pz").outputs["Fac"]; pv = attr_node(m, "pv").outputs["Fac"]
    f = math_node(m, "FRACT", math_node(m, "DIVIDE", pz, P_NODE))
    rp = attr_node(m, "rp").outputs["Fac"]  # 1: kuşak (boğum aralığı farklı)
    fr = math_node(m, "FRACT", math_node(m, "DIVIDE", pz, RAIL_P))
    mixf = node(m, "ShaderNodeMix"); mixf.data_type = "FLOAT"
    link(m, rp, mixf.inputs[0]); link(m, f, mixf.inputs[2]); link(m, fr, mixf.inputs[3])
    d = math_node(m, "ABSOLUTE", math_node(m, "SUBTRACT", mixf.outputs[0], .5))
    band = math_node(m, "SUBTRACT", 1.0, math_node(m, "DIVIDE", d, .045, clamp=True), clamp=True)
    halo = math_node(m, "SUBTRACT", 1.0, math_node(m, "DIVIDE", d, .12, clamp=True), clamp=True)
    base = ramp(m, pv, [(0, srgb("#e6d19e")), (.55, srgb("#dcc48f")), (.8, srgb("#cdbf88")), (1, srgb("#bdb77e"))])
    co = obj_coord(m); x, y, z = sep(m, co)
    streak = noise(m, comb(m, math_node(m, "MULTIPLY", x, 30), math_node(m, "MULTIPLY", y, 30), math_node(m, "ADD", pz, math_node(m, "MULTIPLY", pv, 9))), 2.5, 3, .55)
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", streak, .45), .35, clamp=True), base, srgb("#bba274"))
    # alt uçta toprak/nem koyuluğu
    low = math_node(m, "SUBTRACT", 1.0, math_node(m, "DIVIDE", z, .25, clamp=True), clamp=True)
    c = mix_col(m, math_node(m, "MULTIPLY", low, .35), c, srgb("#9f8c68"))
    c = mix_col(m, math_node(m, "MULTIPLY", halo, .2), c, srgb("#c4a46a"))
    c = mix_col(m, math_node(m, "MULTIPLY", band, .9), c, srgb("#86683c"))
    set_base(m, c, .55); return m


def mat_rope():
    m = principled("rope")
    co = obj_coord(m)
    n = noise(m, co, 60.0, 2, .5)
    c = mix_col(m, n, srgb("#1f1c19"), srgb("#3a342e"))
    set_base(m, c, .9); return m


def cyl(bm, p0, p1, r, seg, rings_t=(), mat=0, caps=(True, True), r_fn=None, attrs=None):
    """p0->p1 silindir; rings_t: ara halka parametreleri (0..1); r_fn(t) yarıçap çarpanı; attrs: {katman: f(t) veya sabit}"""
    p0, p1 = Vector(p0), Vector(p1); ax = (p1 - p0); ln = ax.length; q = ax.normalized().to_track_quat("Z", "Y")
    ts = [0.0] + sorted(rings_t) + [1.0]
    rings = []
    for t in ts:
        rr = r * (r_fn(t) if r_fn else 1)
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg + .3
            v = bm.verts.new(p0 + ax * t + q @ Vector((math.cos(a) * rr, math.sin(a) * rr, 0)))
            if attrs:
                for lay, fn in attrs.items(): v[lay] = fn(t, v) if callable(fn) else fn
            ring.append(v)
        rings.append(ring)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(seg):
            bm.faces.new([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]]).material_index = mat
    if caps[0]: bm.faces.new(rings[0][::-1]).material_index = mat
    if caps[1]: bm.faces.new(rings[-1]).material_index = mat


def torus(bm, c, R, r, maj, mn, rot, mat, attrs):
    vs = []
    for i in range(maj):
        a = 2 * math.pi * i / maj; ring = []
        for j in range(mn):
            b = 2 * math.pi * j / mn
            p = Vector(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
            v = bm.verts.new(Vector(c) + rot @ p)
            for lay, val in attrs.items(): v[lay] = val
            ring.append(v)
        vs.append(ring)
    for i in range(maj):
        a, b = vs[i], vs[(i + 1) % maj]
        for j in range(mn):
            bm.faces.new([a[j], b[j], b[(j + 1) % mn], a[(j + 1) % mn]]).material_index = mat


def build():
    rng = random.Random(5)
    bm = bmesh.new()
    lpz = bm.verts.layers.float.new("pz"); lpv = bm.verts.layers.float.new("pv"); lrp = bm.verts.layers.float.new("rp")
    # dikey sırıklar
    for i in range(NP):
        x = -L / 2 + PSP * (i + .5)
        r = rng.uniform(.020, .024)
        off = rng.uniform(0, P_NODE)
        pv = rng.random() ** 1.8 if rng.random() > .15 else rng.uniform(.75, 1.0)
        top = POLE_TOP + rng.uniform(-.01, .01)
        nodes = []
        k = 0
        while True:
            zn = (k + .5) * P_NODE - off
            if zn > top - .04: break
            if zn > .04: nodes.append(zn / top)
            k += 1
        lean = Vector((rng.uniform(-.006, .006), rng.uniform(-.004, .004), 0))
        cyl(bm, (x, 0, 0), Vector((x, 0, top)) + lean, r, 6, nodes, 0, caps=(False, False),
            r_fn=lambda t, ns=nodes: 1.16 if any(abs(t - n) < 1e-6 for n in ns) else 1.0,
            attrs={lpz: (lambda t, v, o=off, tp=top: t * tp + o), lpv: pv, lrp: 0.0})
    # yatay kuşaklar (ön + arka), boğum desenini x boyunca taşır
    for zr in RAILS:
        for sy in (-1, 1):
            off = .13 if sy < 0 else .29
            cyl(bm, (-L / 2, sy * .045, zr), (L / 2, sy * .045, zr), .023, 8, (), 0, caps=(True, True),
                attrs={lpz: (lambda t, v, o=off: v.co.x + 1.0 + o), lpv: .25 if sy < 0 else .4, lrp: 1.0})
    # üst başlık kuşağı (tamabuchi), sırık uçlarını örter
    cyl(bm, (-L / 2, 0, POLE_TOP + .012), (L / 2, 0, POLE_TOP + .012), .038, 8, (), 0, caps=(True, True),
        attrs={lpz: (lambda t, v: v.co.x + 1.07), lpv: .15, lrp: 1.0})
    # arkada kalın taşıyıcı dikme (parça başına 1, x=0)
    cyl(bm, (0, .11, 0), (0, .11, H + .05), .036, 8, (.27, .55, .8), 0, caps=(False, True),
        attrs={lpz: (lambda t, v: t * (H + .05) * 1.0 + .03), lpv: .5, lrp: 0.0})
    # siyah ip bağları (warabi düğümü izlenimi): kuşak çevresinde eğik halka + sarkan iki uç
    for zr in RAILS:
        for tx in TIES_X:
            rot = Matrix.Rotation(math.radians(90 + rng.uniform(28, 38)), 3, "Y")
            torus(bm, (tx, -.03, zr), .05, .0075, 6, 3, rot, 1, {lpz: 0.0, lpv: 0.0, lrp: 0.0})
            # sarkan uçlar (ince kutucuk)
            for dx in (.004,):
                vs, fs = box(bm, (tx + dx, -.075, zr - .045), (.008, .008, .06), 1)
                for v in vs: v[lpz] = 0.0
                for v in vs: v.co.x += (v.co.z - (zr - .045)) * (.15 if dx > 0 else -.1)
    o = mesh_obj("cit", bm)
    shade_auto(o, 70)
    o.data.materials.append(mat_bamboo()); o.data.materials.append(mat_rope())
    return o


if __name__ == "__main__":
    args = sys.argv[1:] or ["build", "prev"]
    if "build" in args:
        reset(); o = build(); print("cit tris", tri_count(o), tuple(round(a, 3) for a in o.dimensions))
        smart_uv(o, 60, .004)
        bake_keep_slots(o, 1024, 12, "cit")
        export_glb(f"{ASSETS}/cit.glb", [o])
    if "prev" in args:
        reset()
        for dx in (-1.0, 1.0):
            bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/cit.glb")
            for o in bpy.context.selected_objects: o.location.x += dx
        preview(f"{PREV}/cit_1.png", samples=16, elev=12, azim=25)
        preview(f"{PREV}/cit_2_yakin.png", samples=16, elev=6, azim=18, dist=2.2)
        report(f"{ASSETS}/cit.glb")
