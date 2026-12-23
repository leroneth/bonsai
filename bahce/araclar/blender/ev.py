# ev.glb — bahçe yolunun sonundaki küçük Japon çay evi / minka: kalın saman kırma çatı (Tiny Glade iriliği),
# yükseltilmiş ahşap döşeme + engawa verandası, koyu ahşap dikmeler, sıva duvarlar, shoji sürgü kapılar (AYRI mesh,
# malzeme adı tam 'shoji'), saçakta asılı küçük fener (kâğıdı da 'shoji'), girişte basamak taşı.
# Pivot: zemin ortası (çatı izdüşümünün merkezi), giriş -Y. Çalıştır: nice -n 10 python3 ev.py
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from yapi_ortak import *
from mathutils import noise as mnoise
import numpy as np

# --- ölçüler ---
WX = 2.2                 # duvar hattı yarı genişlik (x)
YF, YB = -0.9, 1.5       # ön (shoji) ve arka duvar hattı
YE = -1.6                # engawa dış kenarı
FLOOR = 0.5; DECK = 0.45
WALL_TOP = 2.72; BEAM_B = 2.6
EB = 2.30; ETH = 0.38    # saçak alt kenarı ve saman kalınlığı
RX, RY = 3.0, (-2.1, 2.3)  # çatı saçak dikdörtgeni
RIDGE_Z = 4.62
SL = {"thatch": 0, "wood": 1, "plaster": 2, "stone": 3}
YSHIFT = -(RY[0] + RY[1]) / 2   # çatı merkezini y=0'a al


# ---------------- malzemeler ----------------
def mat_thatch():
    m = principled("thatch"); co = obj_coord(m); x, y, z = sep(m, co)
    n = node(m, "ShaderNodeNewGeometry").outputs["Normal"]; nx, ny, nz = sep(m, n)
    # eğim boyunca çizgiler: ön/arka yüzde x'te sık, yan (kalça) yüzde y'de sık
    sa = noise(m, comb(m, math_node(m, "MULTIPLY", x, 28), math_node(m, "MULTIPLY", y, 2), math_node(m, "MULTIPLY", z, 2)), 2.0, 4, .6)
    sb = noise(m, comb(m, math_node(m, "MULTIPLY", x, 2), math_node(m, "MULTIPLY", y, 28), math_node(m, "MULTIPLY", z, 2)), 2.0, 4, .6)
    wa = math_node(m, "GREATER_THAN", math_node(m, "ABSOLUTE", ny), math_node(m, "ABSOLUTE", nx))
    mf = node(m, "ShaderNodeMix"); mf.data_type = "FLOAT"; link(m, wa, mf.inputs[0]); link(m, sb, mf.inputs[2]); link(m, sa, mf.inputs[3])
    st = mf.outputs[0]
    big = noise(m, co, .6, 2, .5)
    base = mix_col(m, big, srgb("#b9a074"), srgb("#cfb585"))
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", st, .3), 1.4, clamp=True), srgb("#ac9672"), base)
    # yaşlanma: üstte gri, yosun lekeleri
    hi = math_node(m, "DIVIDE", math_node(m, "SUBTRACT", z, 3.2), 1.2, clamp=True)
    c = mix_col(m, math_node(m, "MULTIPLY", hi, .35), c, srgb("#a89f8c"))
    mo = noise(m, co, 1.8, 3, .6)
    moss = math_node(m, "MULTIPLY", math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", mo, .55), 5.0, clamp=True), math_node(m, "GREATER_THAN", nz, .35))
    c = mix_col(m, math_node(m, "MULTIPLY", moss, .5), c, srgb("#929c58"))
    # saman katmanları (Tiny Glade'deki gibi kat kat): her 0.38 m'de bir koyu çizgi, katın üstü açık
    f = math_node(m, "FRACT", math_node(m, "DIVIDE", math_node(m, "SUBTRACT", z, EB + ETH), .38))
    up = math_node(m, "GREATER_THAN", nz, .3)
    ln = math_node(m, "DIVIDE", math_node(m, "SUBTRACT", f, .9), .1, clamp=True)
    c = mix_col(m, math_node(m, "MULTIPLY", up, math_node(m, "MULTIPLY", f, .25)), c, srgb("#8f7a5a"))
    c = mix_col(m, math_node(m, "MULTIPLY", up, math_node(m, "MULTIPLY", ln, .45)), c, srgb("#6e5b40"))
    # saçak kesit bandı (saman uçları): yatay-ish yüzler değil, dik yüzler -> koyu noktalı
    dots = noise(m, co, 60.0, 2, .5)
    edge = math_node(m, "LESS_THAN", nz, .3)
    c = mix_col(m, math_node(m, "MULTIPLY", edge, .45), c, mix_col(m, dots, srgb("#7d6849"), srgb("#a88f66")))
    set_base(m, c, .95); return m


def mat_wood():
    m = principled("wood"); co = obj_coord(m); x, y, z = sep(m, co)
    k = attr_node(m, "kind").outputs["Fac"]     # 0 koyu kiriş/dikme, 1 döşeme tahtası (engawa)
    ax = attr_node(m, "ax").outputs["Fac"]      # damar yönü 0:x 1:z 2:y
    gx = noise(m, comb(m, math_node(m, "MULTIPLY", x, 1.2), math_node(m, "MULTIPLY", y, 30), math_node(m, "MULTIPLY", z, 30)), 3.0, 4, .6)
    gz = noise(m, comb(m, math_node(m, "MULTIPLY", x, 30), math_node(m, "MULTIPLY", y, 30), math_node(m, "MULTIPLY", z, 1.2)), 3.0, 4, .6)
    gy = noise(m, comb(m, math_node(m, "MULTIPLY", x, 30), math_node(m, "MULTIPLY", y, 1.2), math_node(m, "MULTIPLY", z, 30)), 3.0, 4, .6)
    m1 = node(m, "ShaderNodeMix"); m1.data_type = "FLOAT"; link(m, math_node(m, "GREATER_THAN", ax, .5), m1.inputs[0]); link(m, gx, m1.inputs[2]); link(m, gz, m1.inputs[3])
    m2 = node(m, "ShaderNodeMix"); m2.data_type = "FLOAT"; link(m, math_node(m, "GREATER_THAN", ax, 1.5), m2.inputs[0]); link(m, m1.outputs[0], m2.inputs[2]); link(m, gy, m2.inputs[3])
    g = m2.outputs[0]
    dark = mix_col(m, g, srgb("#6c5644"), srgb("#8a705a"))
    # engawa tahtaları: y boyunca 0.13 m'de bir derz
    f = math_node(m, "FRACT", math_node(m, "DIVIDE", y, .13))
    seam = math_node(m, "LESS_THAN", f, .06)
    deck = mix_col(m, g, srgb("#8a7058"), srgb("#a88d72"))
    deck = mix_col(m, math_node(m, "MULTIPLY", seam, .7), deck, srgb("#5a4636"))
    c = mix_col(m, k, dark, deck)
    set_base(m, c, .8); return m


def mat_plaster():
    m = principled("plaster"); co = obj_coord(m); x, y, z = sep(m, co)
    big = noise(m, co, 1.5, 3, .55)
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", big, .3), 1.4, clamp=True), srgb("#e8e3d4"), srgb("#f2efe7"))
    st = noise(m, comb(m, math_node(m, "MULTIPLY", x, 9), math_node(m, "MULTIPLY", y, 9), math_node(m, "MULTIPLY", z, .8)), 2.0, 2, .5)
    top = math_node(m, "DIVIDE", math_node(m, "SUBTRACT", z, 1.9), .7, clamp=True)
    c = mix_col(m, math_node(m, "MULTIPLY", top, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", st, .45), 1.6, clamp=True)), c, srgb("#bdb6a4"))
    set_base(m, c, .92); return m


def mat_stone():
    m = principled("stone"); co = obj_coord(m)
    big = noise(m, co, 2.5, 3, .55)
    c = ramp(m, big, [(.3, srgb("#a29e92")), (.55, srgb("#b6b1a3")), (.75, srgb("#c6c1b4"))])
    nz = sep(m, node(m, "ShaderNodeNewGeometry").outputs["Normal"])[2]
    mo = noise(m, co, 6.0, 3, .6)
    moss = math_node(m, "MULTIPLY", math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", mo, .5), 4.0, clamp=True), math_node(m, "GREATER_THAN", nz, .4))
    c = mix_col(m, math_node(m, "MULTIPLY", moss, .5), c, srgb("#8f9a58"))
    set_base(m, c, .85); return m


# ---------------- yardımcılar ----------------
class B:
    def __init__(s):
        s.bm = bmesh.new(); s.k = s.bm.verts.layers.float.new("kind"); s.ax = s.bm.verts.layers.float.new("ax")

    def add_box(s, c, sz, mat, kind=0.0, ax=None, bev=0.0, seg=1):
        if ax is None:
            ax = 1.0 if sz[2] >= max(sz[0], sz[1]) else (0.0 if sz[0] >= sz[1] else 2.0)
        tmp = bmesh.new(); box(tmp, c, sz, mat)
        if bev > 0:
            bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bev, segments=seg, affect="EDGES", clamp_overlap=True)
            for f in tmp.faces: f.material_index = mat
        return s.merge(tmp, kind, ax)

    def merge(s, tmp, kind=0.0, ax=0.0):
        me = bpy.data.meshes.new("_t"); tmp.to_mesh(me); tmp.free()
        n0 = len(s.bm.verts); s.bm.from_mesh(me); bpy.data.meshes.remove(me)
        s.bm.verts.ensure_lookup_table()
        new = s.bm.verts[n0:]
        for v in new: v[s.k] = kind; v[s.ax] = ax
        return new


def jitter_verts(vs, amp, sc, seed, zfac=1.0):
    for v in vs:
        p = v.co * sc + Vector((seed, seed * .7, seed * 1.3))
        v.co += Vector((mnoise.noise(p), mnoise.noise(p + Vector((5.2, 1.3, 2.7))), mnoise.noise(p + Vector((9.1, 3.3, 7.7))) * zfac)) * amp


def roof(b):
    """kalın, yuvarlak kenarlı saman kırma çatı"""
    bm = bmesh.new()
    y0, y1 = RY
    yc = (y0 + y1) / 2
    fl = .06
    Bv = [bm.verts.new(p) for p in ((-RX, y0, EB), (RX, y0, EB), (RX, y1, EB), (-RX, y1, EB))]
    Ev = [bm.verts.new(p) for p in ((-RX - fl, y0 - fl, EB + ETH), (RX + fl, y0 - fl, EB + ETH), (RX + fl, y1 + fl, EB + ETH), (-RX - fl, y1 + fl, EB + ETH))]
    run = yc - (y0 - fl)
    rx = RX + fl - run
    Rv = [bm.verts.new((-rx, yc, RIDGE_Z)), bm.verts.new((rx, yc, RIDGE_Z))]
    Iv = [bm.verts.new(p) for p in ((-WX - .1, YF - .05, WALL_TOP), (WX + .1, YF - .05, WALL_TOP), (WX + .1, YB + .1, WALL_TOP), (-WX - .1, YB + .1, WALL_TOP))]
    F = bm.faces.new
    F([Ev[0], Ev[1], Rv[1], Rv[0]]); F([Ev[2], Ev[3], Rv[0], Rv[1]]); F([Ev[1], Ev[2], Rv[1]]); F([Ev[3], Ev[0], Rv[0]])
    for i in range(4):
        j = (i + 1) % 4
        F([Bv[i], Bv[j], Ev[j], Ev[i]])
        F([Iv[i], Iv[j], Bv[j], Bv[i]])
    F([Iv[3], Iv[2], Iv[1], Iv[0]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # kenarları yuvarla: saçak üst/alt kenarı + mahya/kalça
    eave_edges = [e for e in bm.edges if all(v in Ev or v in Bv for v in e.verts) and not all(v in Bv for v in e.verts) and not all(v in Ev for v in e.verts)]
    top_edges = [e for e in bm.edges if all(v in Ev for v in e.verts)]
    bot_edges = [e for e in bm.edges if all(v in Bv for v in e.verts)]
    hip_edges = [e for e in bm.edges if (e.verts[0] in Rv) or (e.verts[1] in Rv)]
    hip_edges = [e for e in hip_edges if not all(v in Ev for v in e.verts)]
    bmesh.ops.bevel(bm, geom=hip_edges, offset=.3, segments=3, profile=.55, affect="EDGES", clamp_overlap=True)
    top_edges = [e for e in bm.edges if all(abs(v.co.z - (EB + ETH)) < 1e-4 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=top_edges, offset=.16, segments=3, profile=.6, affect="EDGES", clamp_overlap=True)
    bot_edges = [e for e in bm.edges if all(abs(v.co.z - EB) < 1e-4 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=bot_edges, offset=.1, segments=2, profile=.6, affect="EDGES", clamp_overlap=True)
    # yüzeyi böl ve topak topak oynat (saman demetleri)
    long_e = [e for e in bm.edges if e.calc_length() > .55]
    bmesh.ops.subdivide_edges(bm, edges=long_e, cuts=3, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.normal_update()
    for v in bm.verts:
        if v.co.z < WALL_TOP + .01 and abs(v.co.x) < WX + .2 and YF - .1 < v.co.y < YB + .2: continue  # tavan düz kalsın
        p = v.co * .9
        d = mnoise.noise(p + Vector((3, 1, 7))) * .05 + mnoise.noise(v.co * 2.6) * .018
        n = v.normal
        v.co += n * d
    me = bpy.data.meshes.new("_r"); bm.to_mesh(me); bm.free()
    tb = bmesh.new(); tb.from_mesh(me); bpy.data.meshes.remove(me)
    for f in tb.faces: f.material_index = SL["thatch"]
    rv_ = b.merge(tb, 0.0, 0.0)
    rtop = max(v.co.z for v in rv_)
    # mahya örtüsü (koyu sedir kabuğu) + çapraz çubuklar (umanori)
    rlen = 2 * rx + .15
    tmp = bmesh.new()
    r = bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=10, radius1=.2, radius2=.2, depth=rlen)
    for v in r["verts"]:
        v.co = Matrix.Rotation(math.pi / 2, 3, "Y") @ v.co
        v.co.z *= .75; v.co += Vector((0, yc, rtop - .07))
    for f in tmp.faces: f.material_index = SL["wood"]
    b.merge(tmp, 0.0, 0.0)
    for i in range(5):
        xx = -rx + (2 * rx) * i / 4
        for s in (-1, 1):
            tmp = bmesh.new(); box(tmp, (0, 0, 0), (.06, .62, .06), SL["wood"])
            for v in tmp.verts:
                v.co = Matrix.Rotation(s * math.radians(38), 3, "X") @ v.co + Vector((xx, yc, rtop + .04))
            b.merge(tmp, 0.0, 2.0)


def build():
    rng = random.Random(31)
    b = B()
    W = SL["wood"]; P = SL["plaster"]; S = SL["stone"]
    xs = [-WX, -WX / 2, 0, WX / 2, WX]
    posts = set()
    for x in xs: posts.add((x, YF)); posts.add((x, YB))
    for y in (YF, (YF + YB) / 2, YB): posts.add((-WX, y)); posts.add((WX, y))
    eposts = [(-WX, YE + .06), (WX, YE + .06)]
    # temel taşları (soseki)
    for (x, y) in sorted(posts) + eposts:
        vs = b.add_box((x, y, .06), (.3, .3, .14), S, bev=.035, seg=1)
        jitter_verts(vs, .02, 3.0, x * 7 + y)
        for v in vs: v.co.z = max(v.co.z, -.01)
    # dikmeler
    for (x, y) in sorted(posts):
        b.add_box((x, y, (0.13 + WALL_TOP) / 2), (.13, .13, WALL_TOP - .13), W, bev=.012)
    for (x, y) in eposts:
        b.add_box((x, y, (0.13 + EB + .05) / 2), (.12, .12, EB + .05 - .13), W, bev=.012)
    # engawa altında kısa ayaklar
    for x in xs[1:-1]:
        b.add_box((x, YE + .1, .22), (.09, .09, .3), W)
        b.add_box((x, YE + .1, .03), (.2, .2, .08), S, bev=.02)
    # döşeme
    b.add_box((0, (YF + YB) / 2, FLOOR - .05), (2 * WX + .1, YB - YF + .1, .1), W)
    b.add_box((0, (YE + YF) / 2, DECK - .03), (2 * WX + .26, YF - YE + .02, .06), W, kind=1.0, ax=0.0, bev=.008)
    b.add_box((0, YE + .03, DECK - .11), (2 * WX + .2, .06, .1), W, ax=0.0)            # engawa ön kirişi
    for y in (YF, YB):
        b.add_box((0, y, FLOOR - .14), (2 * WX + .1, .12, .12), W, ax=0.0)            # taban kirişleri
    for x in (-WX, WX):
        b.add_box((x, (YF + YB) / 2, FLOOR - .14), (.12, YB - YF, .12), W, ax=2.0)
    # üst kirişler (duvar başı) + saçak kirişi
    for y in (YF, YB):
        b.add_box((0, y, (BEAM_B + WALL_TOP) / 2), (2 * WX + .3, .15, WALL_TOP - BEAM_B), W, ax=0.0)
    for x in (-WX, WX):
        b.add_box((x, (YF + YB) / 2, (BEAM_B + WALL_TOP) / 2), (.15, YB - YF + .3, WALL_TOP - BEAM_B), W, ax=2.0)
    b.add_box((0, YE + .06, EB + .02), (2 * WX + .5, .14, .14), W, ax=0.0)
    for x in (-WX, WX):  # saçak kirişini duvara bağlayan kollar
        b.add_box((x, (YE + YF) / 2, EB + .06), (.1, YF - YE + .1, .1), W, ax=2.0)
    # duvar panelleri: alt ahşap etek (koshi-ita) + sıva
    def panel(p0, p1, along):
        (a0, a1) = (p0, p1)
        if along == "x":
            x0, x1 = sorted((a0[0], a1[0])); y = a0[1]
            cx, w = (x0 + x1) / 2, x1 - x0 - .13
            b.add_box((cx, y, (FLOOR + .95) / 2), (w, .07, .95 - FLOOR), W, ax=0.0)
            b.add_box((cx, y, (.95 + BEAM_B) / 2), (w, .09, BEAM_B - .95), P)
        else:
            y0, y1 = sorted((a0[1], a1[1])); x = a0[0]
            cy, w = (y0 + y1) / 2, y1 - y0 - .13
            b.add_box((x, cy, (FLOOR + .95) / 2), (.07, w, .95 - FLOOR), W, ax=2.0)
            b.add_box((x, cy, (.95 + BEAM_B) / 2), (.09, w, BEAM_B - .95), P)
    for i in range(4): panel((xs[i], YB), (xs[i + 1], YB), "x")
    for x in (-WX, WX):
        panel((x, YF), (x, (YF + YB) / 2), "y"); panel((x, (YF + YB) / 2), (x, YB), "y")
    # ön cephe: shoji üstü lento + ranma sıvası, alt eşik
    b.add_box((0, YF, 2.29), (2 * WX, .1, .08), W, ax=0.0)
    for i in range(4):
        cx = (xs[i] + xs[i + 1]) / 2
        b.add_box((cx, YF + .02, (2.33 + BEAM_B) / 2), (xs[i + 1] - xs[i] - .13, .08, BEAM_B - 2.33), P)
    b.add_box((0, YF, FLOOR + .015), (2 * WX, .12, .03), W, ax=0.0)
    # basamak taşı (kutsunugi-ishi) + daha alçak ikinci taş
    for (c, sz, sd) in (((0.05, YE - .42, .12), (.95, .55, .26), 1.3), ((-.15, YE - 1.05, .05), (.62, .5, .12), 2.7)):
        tmp = bmesh.new(); box(tmp, c, sz, S)
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=.07, segments=2, profile=.6, affect="EDGES", clamp_overlap=True)
        bmesh.ops.subdivide_edges(tmp, edges=[e for e in tmp.edges if e.calc_length() > .3], cuts=1, use_grid_fill=True)
        for f in tmp.faces: f.material_index = S
        vs = b.merge(tmp)
        jitter_verts(vs, .03, 2.0, sd, .4)
        for v in vs: v.co.z = max(v.co.z, -.02)
    # saçakta asılı küçük fener (çerçeve ahşap; kâğıt shoji mesh'inde)
    lx, ly = 1.55, YE + .06
    b.add_box((lx, ly, EB - .07), (.02, .02, .14), W, ax=1.0)
    b.add_box((lx, ly, 2.0), (.3, .3, .05), W, ax=0.0, bev=.01)        # şapka
    b.add_box((lx, ly, 1.65), (.24, .24, .04), W, ax=0.0)               # taban
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.add_box((lx + sx * .11, ly + sy * .11, 1.82), (.03, .03, .32), W, ax=1.0)
    roof(b)
    o = mesh_obj("ev", b.bm)
    for v in o.data.vertices: v.co.y += YSHIFT
    shade_auto(o, 45)
    for mk in (mat_thatch, mat_wood, mat_plaster, mat_stone): o.data.materials.append(mk())
    return o, (lx, ly)


# ---------------- shoji ----------------
def shoji_image(w=256, h=512):
    img = np.ones((h, w, 3), np.float32)
    paper = np.array(srgb("#f3ecdc"))
    rng = np.random.default_rng(3)
    img[:] = paper
    img *= (1 - .035 * rng.random((h, w, 1)))  # lif dokusu
    yy, xx = np.mgrid[0:h, 0:w]
    img *= (1 - .05 * (np.sin(yy / 23.0) * .5 + .5))[..., None] * 1.0 + .0
    wood = np.array(srgb("#3b2c22")); wood2 = np.array(srgb("#4a3829"))
    fr_x, fr_y = 14, 12
    mask = (xx < fr_x) | (xx >= w - fr_x) | (yy < fr_y) | (yy >= h - fr_y)
    # alt ahşap etek (koshi-ita), v<0.15 (Blender'da satır 0 = alt)
    kick = yy < int(h * .15)
    kumiko = np.zeros_like(mask)
    for k in range(1, 3):
        cx = int(fr_x + (w - 2 * fr_x) * k / 3); kumiko |= (abs(xx - cx) < 3)
    top0 = int(h * .15)
    for k in range(1, 6):
        cy = int(top0 + (h - fr_y - top0) * k / 6); kumiko |= (abs(yy - cy) < 2)
    kumiko &= ~kick
    img[kumiko] = wood2
    img[kick] = wood2 * (1 - .15 * ((xx[kick] // 32) % 2))[:, None]
    img[mask] = wood
    img[abs(yy - top0) < 5] = wood
    im = bpy.data.images.new("shoji", w, h)
    px = np.concatenate([np.clip(img, 0, 1), np.ones((h, w, 1), np.float32)], axis=2)
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = "/tmp/shoji.png"; im.file_format = "PNG"; im.save()
    return im


def shoji_mesh(lantern):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap")
    xs = [-WX, -WX / 2, 0, WX / 2, WX]
    z0, z1 = FLOOR + .03, 2.25
    def panel(x0, x1, y, z0, z1, uvr=(0, 1, 0, 1), th=.025):
        vs, fs = box(bm, ((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0, th, z1 - z0), 0)
        for f in fs:
            for l in f.loops:
                if abs(f.normal.y) > .5:
                    u = (l.vert.co.x - x0) / (x1 - x0)
                    if f.normal.y > 0: u = 1 - u
                    v = (l.vert.co.z - z0) / (z1 - z0)
                else:
                    u, v = .02, (l.vert.co.z - z0) / (z1 - z0)
                l[uv].uv = (uvr[0] + (uvr[1] - uvr[0]) * u, uvr[2] + (uvr[3] - uvr[2]) * v)
    for i in range(4):
        a, c = xs[i] + .065, xs[i + 1] - .065
        mid = (a + c) / 2
        panel(a, mid + .015, YF - .012, z0, z1)
        panel(mid - .015, c, YF + .018, z0, z1)
    # fener kâğıdı: 4 yüz, kafesli bölge
    lx, ly = lantern
    for (cx, cy, sx, sy) in ((lx, ly - .1, .2, .01), (lx, ly + .1, .2, .01), (lx - .1, ly, .01, .2), (lx + .1, ly, .01, .2)):
        vs, fs = box(bm, (cx, cy, 1.82), (sx, sy, .3), 0)
        for f in fs:
            for l in f.loops:
                a = (l.vert.co.x - (cx - .1)) / .2 if sy < .05 else (l.vert.co.y - (cy - .1)) / .2
                l[uv].uv = (.06 + .88 * a, .45 + .3 * (l.vert.co.z - 1.67) / .3)
    o = mesh_obj("ev_shoji", bm)
    for v in o.data.vertices: v.co.y += YSHIFT
    m = bpy.data.materials.new("shoji"); m.use_nodes = True
    t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = shoji_image()
    bb = bsdf(m); link(m, t.outputs["Color"], bb.inputs["Base Color"]); bb.inputs["Roughness"].default_value = .9
    o.data.materials.append(m)
    return o


if __name__ == "__main__":
    args = sys.argv[1:] or ["build", "prev"]
    if "build" in args:
        reset()
        o, lant = build(); s = shoji_mesh(lant)
        print("ev tris", tri_count(o), "shoji tris", tri_count(s), tuple(round(a, 3) for a in o.dimensions))
        smart_uv(o, 60, .004)
        bake_keep_slots(o, 1024, 12, "ev")
        export_glb(f"{ASSETS}/ev.glb", [o, s])
    if "prev" in args:
        reset(); bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/ev.glb")
        preview(f"{PREV}/ev_1.png", samples=16, elev=18, azim=30)
        preview(f"{PREV}/ev_2_on.png", samples=16, elev=8, azim=-12, dist=7.5)
        report(f"{ASSETS}/ev.glb")
