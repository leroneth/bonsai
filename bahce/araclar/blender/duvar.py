# duvar.glb (3.0 m uç uca dikişsiz düz parça) + duvar_kose.glb (köşe/uç sütunu)
# Çalıştır: nice -n 10 python3 duvar.py   (sabit tohum: aynı sonucu üretir)
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from yapi_ortak import *
from mathutils import noise as mnoise

L = 3.0            # parça boyu (X)
T = 0.30           # sıva gövde kalınlığı
PL_H = 0.25        # taş kaide yüksekliği
BODY_TOP = 1.63    # sıva üstü
BAND_TOP = 1.70    # ahşap kuşak üstü
EAVE_Y = 0.32      # başlık saçak yarı genişliği
EAVE_Z = 1.735
RIDGE_Z = 1.88; RIDGE_R = 0.07   # mahya silindiri (üstü 1.95)
NTILE = 16         # parça başına yuvarlak kiremit sırası (aralık 0.1875: uç uca hizalı)
SLOT = {"stone": 0, "plaster": 1, "wood": 2, "tile": 3}


# ---------------- malzemeler ----------------
def mat_stone():
    m = principled("stone"); r = attr_node(m, "rnd").outputs["Fac"]
    co = obj_coord(m)
    big = noise(m, co, 2.2, 3, .55)
    c1 = ramp(m, r, [(0, srgb("#aeaa9e")), (.3, srgb("#c0bbad")), (.65, srgb("#d0cbbd")), (1, srgb("#b8b3a4"))])
    c2 = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", big, .45), 1.2, clamp=True), .6), c1, srgb("#8a8d80"))
    # harç (rnd<0)
    mort = math_node(m, "LESS_THAN", r, 0.0)
    c3 = mix_col(m, mort, c2, srgb("#a29d90"))
    # yukarı bakan yüzlerde yosun lekesi
    nz = sep(m, node(m, "ShaderNodeNewGeometry").outputs["Normal"])[2]
    mn = noise(m, co, 5.0, 3, .6)
    moss = math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", nz, .55, clamp=True),
                     math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", mn, .45), 6.0, clamp=True))
    c4 = mix_col(m, math_node(m, "MULTIPLY", moss, 1.2, clamp=True), c3, srgb("#8f9a58"))
    set_base(m, c4, .88); return m


def mat_plaster():
    m = principled("plaster")
    x, y, z = sep(m, obj_coord(m))
    big = periodic_noise(m, L, 1.4, 2, .5)
    base = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", big, .3), 1.4, clamp=True), srgb("#e6e3d8"), srgb("#efeee7"))
    # alt kısımda yumuşak lekeler (sıçrama + nem)
    stn = periodic_noise(m, L, 3.2, 3, .6, seed=7.3)
    lowmask = math_node(m, "SUBTRACT", 1.0, math_node(m, "DIVIDE", math_node(m, "SUBTRACT", z, PL_H), .55, clamp=True), clamp=True)
    s1 = math_node(m, "MULTIPLY", lowmask, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", stn, .34), 2.6, clamp=True))
    c = mix_col(m, math_node(m, "MULTIPLY", s1, .8), base, srgb("#aaa088"))
    splash = math_node(m, "SUBTRACT", 1.0, math_node(m, "DIVIDE", math_node(m, "SUBTRACT", z, PL_H), .12, clamp=True), clamp=True)
    c = mix_col(m, math_node(m, "MULTIPLY", splash, .45), c, srgb("#a29a86"))
    # başlık altından ince kir akıntısı: dikey çizgiler (x'te periyodik, z'de gerilmiş)
    st = periodic_noise(m, L, 9.0, 2, .5, zmul=.08, seed=2.1)
    topmask = math_node(m, "DIVIDE", math_node(m, "SUBTRACT", z, BODY_TOP - .5), .5, clamp=True)
    topmask = math_node(m, "POWER", topmask, 2.2)
    s2 = math_node(m, "MULTIPLY", topmask, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", st, .45), 3.0, clamp=True))
    c = mix_col(m, math_node(m, "MULTIPLY", s2, .7), c, srgb("#8e8b80"))
    hair = math_node(m, "DIVIDE", math_node(m, "SUBTRACT", z, BODY_TOP - .06), .06, clamp=True)
    c = mix_col(m, math_node(m, "MULTIPLY", hair, .45), c, srgb("#8f8b80"))
    set_base(m, c, .92); return m


def mat_wood():
    m = principled("wood")
    co = obj_coord(m)
    x, y, z = sep(m, co)
    g = noise(m, comb(m, math_node(m, "MULTIPLY", x, 1.5), math_node(m, "MULTIPLY", y, 40), math_node(m, "MULTIPLY", z, 30)), 3.0, 4, .6)
    c = mix_col(m, g, srgb("#665240"), srgb("#836b56"))
    set_base(m, c, .75); return m


def mat_tile():
    m = principled("tile")
    big = periodic_noise(m, L, 2.0, 2, .5, seed=3.0)
    c = mix_col(m, big, srgb("#4f5357"), srgb("#63686c"))
    r = attr_node(m, "rnd").outputs["Fac"]
    c = mix_col(m, math_node(m, "MULTIPLY", r, .25), c, srgb("#6b7073"))
    sp = periodic_noise(m, L, 14.0, 2, .6, seed=11.0)
    nz = sep(m, node(m, "ShaderNodeNewGeometry").outputs["Normal"])[2]
    lic = math_node(m, "MULTIPLY", math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", sp, .62), 8.0, clamp=True), math_node(m, "GREATER_THAN", nz, .3))
    c = mix_col(m, math_node(m, "MULTIPLY", lic, .25), c, srgb("#6d7250"))
    set_base(m, c, .55); return m


def assign_mats(parts):
    ms = [mk() for mk in (mat_stone, mat_plaster, mat_wood, mat_tile)]
    for o in parts:
        for mm in ms: o.data.materials.append(mm)


# ---------------- geometri ----------------
def jitter(bm, amp, sc, seed, keep_x=None):
    for v in bm.verts:
        if keep_x is not None and abs(abs(v.co.x) - keep_x) < 1e-4: continue
        p = v.co * sc + Vector((seed, seed * .7, seed * 1.3))
        v.co += Vector((mnoise.noise(p), mnoise.noise(p + Vector((5.2, 1.3, 2.7))), mnoise.noise(p + Vector((9.1, 3.3, 7.7))))) * amp


def stones_row(L, ycen, face_sign, rng, x0, x1, z0, z1, depth):
    """x0..x1 boyunca bir sıra yamuk taş (kutu + pah + titreşim). face_sign: -1 ön (-Y), +1 arka."""
    bm = bmesh.new(); rl = bm.verts.layers.float.new("rnd")
    x = x0 - rng.uniform(.05, .2)
    while x < x1:
        w = rng.uniform(.26, .56)
        split = rng.random() < .12
        hs = [(z0, z1)] if not split else [(z0, z0 + (z1 - z0) * .52), (z0 + (z1 - z0) * .52, z1)]
        for (a, b) in hs:
            hh = (b - a) - .014 - rng.uniform(-.02, .05)
            ww = w - .018 if not split else w * rng.uniform(.8, 1.0) - .018
            vs, fs = box(bm, (x + w / 2, ycen + face_sign * rng.uniform(-.008, .008), a + .007 + hh / 2), (ww, depth, hh), SLOT["stone"])
            rv = rng.random()
            for v in vs: v[rl] = rv
        x += w
    # pah (yumuşak köşe), sonra hafif yamukluk
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.04, segments=1, profile=.5, affect="EDGES", clamp_overlap=True)
    # gömülü (çekirdeğe bakan) yüzleri sil
    dead = [f for f in bm.faces if f.normal.y * face_sign < -.8]
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    jitter(bm, .02, 3.0, rng.random() * 100)
    # uçları düz kes
    for sx in (-1, 1):
        g = list(bm.verts) + list(bm.edges) + list(bm.faces)
        r = bmesh.ops.bisect_plane(bm, geom=g, plane_co=(sx * L / 2, 0, 0), plane_no=(sx, 0, 0), clear_outer=True)
    for f in bm.faces: f.material_index = SLOT["stone"]
    return bm


def plaster_body(bm, L, x0, x1, y0, y1, z0, z1, nx, nz, amp=.005, periodic=True):
    rl = bm.verts.layers.float.get("rnd") or bm.verts.layers.float.new("rnd")
    def dy(x, z):
        if not periodic: k = 2 * math.pi / L
        k = 2 * math.pi / L
        return amp * (math.sin(2 * k * x + 1.3) * math.sin(5.1 * z + .4) + .6 * math.sin(5 * k * x + .4) * math.cos(3.3 * z + 1.1)
                      + .35 * math.sin(9 * k * x + 2.0) * math.sin(11 * z))
    grids = {}
    for side, yb in (("f", y0), ("b", y1)):
        g = []
        for i in range(nx + 1):
            xx = x0 + (x1 - x0) * i / nx; col = []
            for j in range(nz + 1):
                zz = z0 + (z1 - z0) * j / nz
                d = dy(xx, zz) * (1 - (j == nz) * .6)
                v = bm.verts.new((xx, yb - d if side == "f" else yb + d * .8, zz)); v[rl] = 0; col.append(v)
            g.append(col)
        grids[side] = g
        for i in range(nx):
            for j in range(nz):
                q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]
                if side == "b": q.reverse()
                f = bm.faces.new(q); f.material_index = SLOT["plaster"]
    # uç yüzleri
    for i, rev in ((0, False), (nx, True)):
        loop = [grids["f"][i][j] for j in range(nz + 1)] + [grids["b"][i][j] for j in range(nz, -1, -1)]
        if rev: loop.reverse()
        f = bm.faces.new(loop); f.material_index = SLOT["plaster"]


def tile_cap(bm, x0, x1, ntile, eave_y, eave_z, ridge_z, ridge_r, rng, closed_ends=True):
    rl = bm.verts.layers.float.get("rnd") or bm.verts.layers.float.new("rnd")
    tm = SLOT["tile"]
    # saçak tahtası
    vs, fs = box(bm, ((x0 + x1) / 2, 0, eave_z - .0175 - .01), (x1 - x0, 2 * eave_y - .02, .035), tm)
    for v in vs: v[rl] = 0
    # iki eğim levhası (düz kiremit katmanı)
    top_y = .075; top_z = ridge_z - .03
    for s in (-1, 1):
        th = .035
        pts = [(s * eave_y, eave_z), (s * top_y, top_z), (s * top_y, top_z - th), (s * eave_y, eave_z - th)]
        a = [bm.verts.new((x0, p[0], p[1])) for p in pts]; b = [bm.verts.new((x1, p[0], p[1])) for p in pts]
        for v in a + b: v[rl] = .2
        for k in range(4):
            q = [a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]]
            if s < 0: q.reverse()
            bm.faces.new(q).material_index = tm
        if closed_ends:
            f1 = bm.faces.new(a[::-1] if s > 0 else a); f1.material_index = tm
            f2 = bm.faces.new(b if s > 0 else b[::-1]); f2.material_index = tm
    # yuvarlak örtü kiremitleri (marugawara), eğim boyunca
    rr = .058; seg = 5
    sp = (x1 - x0) / ntile
    for s in (-1, 1):
        dirv = Vector((0, top_y - s * eave_y * s if False else (s * top_y - s * eave_y), top_z - eave_z))
        ln = dirv.length; dn = dirv.normalized()
        up = Vector((0, -dn.z, dn.y)) if s < 0 else Vector((0, dn.z, -dn.y))
        if up.z < 0: up = -up
        for t in range(ntile):
            cx = x0 + sp * (t + .5)
            rv = rng.random()
            start = Vector((cx, s * (eave_y + .025), eave_z + .0));
            ring0, ring1 = [], []
            for k in range(seg + 1):
                a = math.pi * k / seg
                off = Vector((math.cos(a) * rr, 0, 0)) + up * (math.sin(a) * rr * .95)
                p0 = start + off - dn * .0
                p1 = start + dn * (ln + .03) + off
                v0 = bm.verts.new(p0); v1 = bm.verts.new(p1); v0[rl] = rv; v1[rl] = rv
                ring0.append(v0); ring1.append(v1)
            for k in range(seg):
                q = [ring0[k], ring0[k + 1], ring1[k + 1], ring1[k]]
                if s < 0: q.reverse()
                bm.faces.new(q).material_index = tm
            # saçak ucunda yarım daire kapak (tomoe)
            cap = ring0[::-1] if s > 0 else ring0
            bm.faces.new(cap).material_index = tm
    # mahya: kutu (noshi) + silindir
    vs, fs = box(bm, ((x0 + x1) / 2, 0, ridge_z - .055), (x1 - x0, .17, .09), tm)
    for v in vs: v[rl] = .5
    r = bmesh.ops.create_cone(bm, cap_ends=closed_ends, cap_tris=False, segments=8, radius1=ridge_r, radius2=ridge_r, depth=x1 - x0)
    for v in r["verts"]:
        v.co = Matrix.Rotation(math.pi / 2, 3, "Y") @ v.co + Vector(((x0 + x1) / 2, 0, ridge_z)); v[rl] = .35
    for f in {f for v in r["verts"] for f in v.link_faces}: f.material_index = tm


def build_wall():
    rng = random.Random(17)
    o_parts = []
    # taş kaide: harç çekirdek + ön/arka taş sıraları
    bm = bmesh.new(); rl = bm.verts.layers.float.new("rnd")
    vs, fs = box(bm, (0, 0, (PL_H - .01) / 2), (L, .33, PL_H - .01), SLOT["stone"])
    for v in vs: v[rl] = -1
    o_parts.append(mesh_obj("core", bm))
    for sgn in (-1, 1):
        o_parts.append(mesh_obj("st%d" % sgn, stones_row(L, sgn * .155, sgn, rng, -L / 2, L / 2, 0.0, PL_H + .01, .07)))
    # sıva gövde + ahşap kuşak + dikmeler + başlık
    bm = bmesh.new(); rl = bm.verts.layers.float.new("rnd")
    plaster_body(bm, L, -L / 2, L / 2, -T / 2, T / 2, PL_H - .02, BODY_TOP, 12, 5)
    vs, fs = box(bm, (0, 0, (BODY_TOP + BAND_TOP) / 2 - .005), (L, T + .03, BAND_TOP - BODY_TOP + .01), SLOT["wood"])
    for s in (-1, 1):  # orta dikme (gercek_1'deki gibi), 3 m aralıkla tekrarlar
        box(bm, (0, s * (T / 2 + .006), (PL_H + BODY_TOP) / 2), (.1, .02, BODY_TOP - PL_H), SLOT["wood"])
    tile_cap(bm, -L / 2, L / 2, NTILE, EAVE_Y, EAVE_Z, RIDGE_Z, RIDGE_R, rng)
    o_parts.append(mesh_obj("upper", bm))
    assign_mats(o_parts)
    o = join(o_parts, "duvar")
    shade_auto(o, 55)
    return o


def build_corner():
    rng = random.Random(23)
    S = .48
    parts = []
    bm = bmesh.new(); rl = bm.verts.layers.float.new("rnd")
    vs, fs = box(bm, (0, 0, .135), (S + .08, S + .08, .27), SLOT["stone"])
    for v in vs: v[rl] = .3
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.03, segments=2, profile=.6, affect="EDGES", clamp_overlap=True)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .2], cuts=1, use_grid_fill=True)
    jitter(bm, .012, 4.0, 3.3)
    for v in bm.verts: v.co.z = max(v.co.z, 0.0)
    parts.append(mesh_obj("kb", bm))
    bm = bmesh.new(); rl = bm.verts.layers.float.new("rnd")
    top = 2.0
    # dört yüzlü sıva gövde (köşe sütun): basit kutu, hafif eğri
    vs, fs = box(bm, (0, 0, (.25 + top) / 2), (S, S, top - .25), SLOT["plaster"])
    for v in vs: v[rl] = 0
    box(bm, (0, 0, top + .035), (S + .03, S + .03, .07), SLOT["wood"])
    # kırma (dört eğimli) mini başlık
    ez, pz, E = top + .1, top + .3, .40
    tm = SLOT["tile"]
    vs, fs = box(bm, (0, 0, ez - .02), (2 * E, 2 * E, .035), tm)
    for v in vs: v[rl] = .1
    r = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=4, radius1=E * 1.414, radius2=.06, depth=pz - ez)
    for v in r["verts"]:
        v.co = Matrix.Rotation(math.pi / 4, 3, "Z") @ v.co + Vector((0, 0, (ez + pz) / 2)); v[rl] = .2
    for f in {f for v in r["verts"] for f in v.link_faces}: f.material_index = tm
    # her yüzde 3 yuvarlak kiremit
    for k in range(4):
        R = Matrix.Rotation(k * math.pi / 2, 3, "Z")
        for t in (-.2, 0, .2):
            a0 = Vector((t, -E - .02, ez + .01)); a1 = Vector((t * .3, -.06, pz - .01))
            dv = (a1 - a0); cone = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=.035, radius2=.03, depth=dv.length)
            q = dv.normalized().to_track_quat("Z", "Y")
            rv = rng.random()
            for v in cone["verts"]:
                v.co = R @ (q @ v.co + (a0 + a1) / 2); v[rl] = rv
            for f in {f for v in cone["verts"] for f in v.link_faces}: f.material_index = tm
    # tepe süsü
    s = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=.07)
    for v in s["verts"]: v.co.z = v.co.z * .8 + pz + .03; v[rl] = .5
    for f in {f for v in s["verts"] for f in v.link_faces}: f.material_index = tm
    parts.append(mesh_obj("ku", bm))
    assign_mats(parts)
    o = join(parts, "duvar_kose")
    shade_auto(o, 55)
    return o


def make(which):
    reset()
    o = build_wall() if which == "duvar" else build_corner()
    print(which, "tris", tri_count(o))
    smart_uv(o, 60, .006)
    bake_keep_slots(o, 1024 if which == "duvar" else 512, 12, which)
    p = f"{ASSETS}/{which}.glb"
    export_glb(p, [o])
    return p


if __name__ == "__main__":
    which = sys.argv[1:] or ["duvar", "duvar_kose", "prev"]
    for w in which:
        if w in ("duvar", "duvar_kose"):
            make(w)
        if w == "prev":
            # dikiş testi: iki parça uç uca + uçta köşe sütunu
            reset()
            for dx in (-1.5, 1.5):
                bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/duvar.glb")
                for o in bpy.context.selected_objects: o.location.x += dx
            bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/duvar_kose.glb")
            for o in bpy.context.selected_objects: o.location.x += 3.0
            preview(f"{PREV}/duvar_1.png", samples=16, elev=14, azim=28)
            cam = bpy.data.objects["_cam"]
            preview(f"{PREV}/duvar_2_yakin.png", samples=16, elev=8, azim=30, dist=4.0)
            for w2 in ("duvar", "duvar_kose"):
                report(f"{ASSETS}/{w2}.glb")
