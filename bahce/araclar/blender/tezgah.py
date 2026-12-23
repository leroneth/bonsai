# tezgah.glb — Herons tarzı çalışma tezgâhı (yakın plan "tezgâh" ekranı için)
# Beton briket yığınları (3 yığın x 2 sütun) üstünde kereste + kontrplak tabla (2.4 x 1.0, üst yüz z=0.90),
# altında iç içe dizilmiş siyah plastik eğitim saksıları ve pişmiş toprak saksılar; tablanın bir ucunda bakır/alüminyum
# tel makaraları, iç bükey kesici (concave cutter) ve toprak kepçesi. Orta bölge (x=0 civarı) BOŞ: döner tabla + ağaç gelir.
# Pivot: tabla üst yüzünün merkezinin zemine izdüşümü. İki mesh: tezgah (gövde+eşyalar) ve tezgah_ust (tabla, ayrı 1024 doku).
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from yapi_ortak import *
from mathutils import noise as mnoise

TOP = 0.90; TW, TD, TT = 2.4, 1.0, 0.03
BEAM = 0.09
BLK = (0.39, 0.19, 0.19)   # x, y, z
NBL = 4
SL = {"concrete": 0, "wood": 1, "plastic": 2, "terracotta": 3, "metal": 4}


# ---------------- malzemeler ----------------
def mat_concrete():
    m = principled("concrete"); co = obj_coord(m)
    rv = attr_node(m, "rv").outputs["Fac"]
    big = noise(m, co, 4.0, 3, .6); fine = noise(m, co, 40.0, 2, .6)
    c = ramp(m, rv, [(0, srgb("#c2bfb7")), (.5, srgb("#cfcbc1")), (1, srgb("#b8b6b0"))])
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", big, .3), 1.3, clamp=True), srgb("#aaa79f"), c)
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", fine, .55), 2.0, clamp=True), c, srgb("#c2beb3"))
    set_base(m, c, .95); return m


def mat_wood():
    m = principled("wood"); co = obj_coord(m); x, y, z = sep(m, co)
    k = attr_node(m, "kind").outputs["Fac"]   # 0 kereste, 1 kontrplak tabla
    g = noise(m, comb(m, math_node(m, "MULTIPLY", x, 1.0), math_node(m, "MULTIPLY", y, 22), math_node(m, "MULTIPLY", z, 22)), 3.0, 5, .6)
    beam = mix_col(m, g, srgb("#9c8462"), srgb("#b89c74"))
    # kontrplak: geniş, yumuşak damar + toprak lekeleri + su halkası izleri
    gp = noise(m, comb(m, math_node(m, "MULTIPLY", x, .7), math_node(m, "MULTIPLY", y, 9), z), 2.0, 5, .65)
    ply = mix_col(m, gp, srgb("#b8946a"), srgb("#d1b083"))
    dirt = noise(m, co, 1.6, 4, .6)
    ply = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", dirt, .55), 3.0, clamp=True), .45), ply, srgb("#8a6e52"))
    sp = noise(m, co, 14.0, 2, .5)
    ply = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", sp, .66), 6.0, clamp=True), ply, srgb("#5a4535"))
    # tablanın kenarı (yan yüzler) koyu katman çizgileri
    nz = sep(m, node(m, "ShaderNodeNewGeometry").outputs["Normal"])[2]
    side = math_node(m, "LESS_THAN", math_node(m, "ABSOLUTE", nz), .5)
    lay = math_node(m, "GREATER_THAN", math_node(m, "SINE", math_node(m, "MULTIPLY", z, 900)), .4)
    ply = mix_col(m, math_node(m, "MULTIPLY", side, math_node(m, "MULTIPLY", lay, .5)), ply, srgb("#6e543c"))
    c = mix_col(m, k, beam, ply)
    set_base(m, c, .8); return m


def mat_plastic():
    m = principled("plastic"); co = obj_coord(m)
    n = noise(m, co, 6.0, 2, .5)
    c = mix_col(m, n, srgb("#151617"), srgb("#26282a"))
    d = noise(m, co, 2.0, 3, .6)
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", d, .55), 2.0, clamp=True), c, srgb("#5b5248"))  # toz
    set_base(m, c, .45); return m


def mat_terracotta():
    m = principled("terracotta"); co = obj_coord(m)
    rv = attr_node(m, "rv").outputs["Fac"]
    c = ramp(m, rv, [(0, srgb("#a9592f")), (.5, srgb("#b5653c")), (1, srgb("#9c6a4c"))])
    d = noise(m, co, 5.0, 3, .6)
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", d, .5), 2.0, clamp=True), c, srgb("#c9a88a"))  # kireç tozu
    set_base(m, c, .85); return m


def mat_metal():
    m = principled("metal")
    rv = attr_node(m, "rv").outputs["Fac"]   # 0 çelik, .5 alüminyum, 1 bakır
    c = ramp(m, rv, [(0, srgb("#4a4d50")), (.4, srgb("#4a4d50")), (.45, srgb("#a9adb0")), (.8, srgb("#a9adb0")), (.85, srgb("#b87333")), (1, srgb("#b87333"))])
    co = obj_coord(m); n = noise(m, co, 80.0, 1, .5)
    c = mix_col(m, math_node(m, "MULTIPLY", n, .25), c, (0, 0, 0))
    set_base(m, c, .4); return m


# ---------------- geometri ----------------
class B:
    def __init__(s):
        s.bm = bmesh.new(); s.rv = s.bm.verts.layers.float.new("rv"); s.k = s.bm.verts.layers.float.new("kind")

    def merge(s, tmp, rv=0.0, kind=0.0):
        me = bpy.data.meshes.new("_t"); tmp.to_mesh(me); tmp.free()
        n0 = len(s.bm.verts); s.bm.from_mesh(me); bpy.data.meshes.remove(me)
        s.bm.verts.ensure_lookup_table(); new = s.bm.verts[n0:]
        for v in new: v[s.rv] = rv; v[s.k] = kind
        return new


def cinder(b, c, rot, rv):
    """iki gözlü briket: gözler Y yönünde açık (önden görünür)"""
    tmp = bmesh.new(); bx, by, bz = BLK; t = .032
    box(tmp, (0, 0, -bz / 2 + t / 2), (bx, by, t), SL["concrete"])
    box(tmp, (0, 0, bz / 2 - t / 2), (bx, by, t), SL["concrete"])
    for xx in (-bx / 2 + t / 2, 0, bx / 2 - t / 2):
        box(tmp, (xx, 0, 0), (t if xx else t * 1.1, by, bz - 2 * t + .002), SL["concrete"])
    for v in tmp.verts:
        p = v.co * 6 + Vector((c[0] * 3, c[1] * 3, c[2] * 3))
        v.co += Vector((mnoise.noise(p), mnoise.noise(p + Vector((3, 3, 3))), mnoise.noise(p + Vector((7, 1, 2))))) * .0035
        v.co = Matrix.Rotation(rot, 3, "Z") @ v.co + Vector(c)
    b.merge(tmp, rv)


def lathe(bm, prof, seg, mat, center, axis="Z", cap_bottom=True, rot=None):
    """prof: [(r, h)] alttan üste; kenar halkaları dönerek. axis: 'Z' dik, 'Y' yatık (Y boyunca)"""
    rings = []
    for (r, h) in prof:
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            p = Vector((math.cos(a) * r, math.sin(a) * r, h))
            if axis == "Y": p = Vector((p.x, -p.z, p.y))
            if axis == "X": p = Vector((p.z, p.y, -p.x))
            if rot is not None: p = rot @ p
            ring.append(bm.verts.new(p + Vector(center)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        a, c = rings[i], rings[i + 1]
        for k in range(seg):
            bm.faces.new([a[k], a[(k + 1) % seg], c[(k + 1) % seg], c[k]]).material_index = mat
    if cap_bottom: bm.faces.new(rings[0][::-1]).material_index = mat
    return rings


def pot_stack(b, center, n, r0, r1, h, mat, rv, axis="Z", seg=12, rot=None):
    """iç içe n saksı: alttaki saksının gövdesi + her biri için ağız halkası; en üstte içi + karanlık dip"""
    prof = [(r0, 0), (r1, h)]
    for k in range(n):
        zt = h + k * .028
        prof += [(r1 + .008, zt - .006), (r1 + .009, zt + .012), (r1 - .001, zt + .016)]
    top = prof[-1][1]
    prof += [(r1 - .012, top - .01), (r0 * .9, top - h * .7)]
    tmp = bmesh.new()
    rings = lathe(tmp, prof, seg, mat, center, axis, True, rot)
    tmp.faces.new(rings[-1]).material_index = mat
    b.merge(tmp, rv)


def spool(b, c, r, h, rv, wire_rv):
    tmp = bmesh.new()
    prof = [(r * .35, 0), (r, 0), (r, .008), (r * .9, .01), (r * .92, h - .01), (r, h - .01), (r, h), (r * .35, h)]
    rings = lathe(tmp, prof, 14, SL["metal"], c, "Z", False)
    for f in tmp.faces: f.material_index = SL["metal"]
    me_rv = []
    b2 = b.merge(tmp, wire_rv)
    # plastik makara flanşları: ayrı ince diskler (siyah plastik)
    for z in (0, h - .006):
        t2 = bmesh.new(); lathe(t2, [(r * 1.08, 0), (r * 1.08, .006)], 14, SL["plastic"], (c[0], c[1], c[2] + z), "Z", True)
        t2.faces.new([v for v in t2.verts][-14:]).material_index = SL["plastic"]
        b.merge(t2, 0)


def cutter(b, c, ang):
    """iç bükey kesici: iki sap + çene"""
    R = Matrix.Rotation(ang, 3, "Z"); tmp = bmesh.new()
    for s in (-1, 1):
        # sap: uzun ince, uca doğru açılan
        a0 = Vector((0, 0, 0)); a1 = Vector((-.19, s * .03, 0))
        d = a1 - a0; q = d.normalized().to_track_quat("Z", "Y")
        cone = bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=.006, radius2=.007, depth=d.length)
        for v in cone["verts"]: v.co = q @ v.co + (a0 + a1) / 2
    # çene (iki yarım kama)
    vs, fs = box(tmp, (.035, 0, 0), (.06, .022, .012), 0)
    for v in vs:
        if v.co.x > .05: v.co.y *= .4
    for v in tmp.verts: v.co = R @ v.co + Vector(c)
    for f in tmp.faces: f.material_index = SL["metal"]
    b.merge(tmp, 0.0)


def scoop(b, c, ang):
    tmp = bmesh.new(); R = Matrix.Rotation(ang, 3, "Z"); r = .038; L = .16
    seg = 10
    prof = [(r, 0), (r, L)]
    rings = lathe(tmp, prof, seg, SL["metal"], (0, 0, 0), "X", True)
    # ağzı eğik kes: ön halka (x=L) üst kısmını geri çek
    for v in rings[1]:
        v.co.x -= (v.co.z + r) / (2 * r) * .09
    # sap
    cone = bmesh.ops.create_cone(tmp, cap_ends=True, segments=6, radius1=.012, radius2=.012, depth=.1)
    for v in cone["verts"]: v.co = Matrix.Rotation(math.pi / 2, 3, "Y") @ v.co + Vector((-.05, 0, 0))
    for v in tmp.verts:
        v.co.z += r
        v.co = R @ v.co + Vector(c)
    for f in tmp.faces: f.material_index = SL["metal"]
    b.merge(tmp, .6)


def build():
    rng = random.Random(41)
    b = B()
    # briket yığınları
    for sx in (-1.0, 0.0, 1.0):
        for sy in (-.34, .34):
            for k in range(NBL):
                cinder(b, (sx + rng.uniform(-.015, .015), sy + rng.uniform(-.01, .01), BLK[2] * (k + .5) + .001 * k),
                       rng.uniform(-.03, .03), rng.random())
    # kereste kirişler (blokların üstünde, X boyunca)
    zb = NBL * BLK[2] + .004
    for sy in (-.34, .34):
        tmp = bmesh.new(); box(tmp, (0, sy, zb + BEAM / 2), (TW - .06, .09, BEAM), SL["wood"])
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=.006, segments=1, affect="EDGES")
        for f in tmp.faces: f.material_index = SL["wood"]
        b.merge(tmp, 0, 0.0)
    for sx in (-1.0, 1.0):  # kısa çapraz kirişler
        tmp = bmesh.new(); box(tmp, (sx * 1.12, 0, zb + BEAM / 2), (.09, .6, BEAM), SL["wood"]); b.merge(tmp, 0, 0.0)
    # tabla altındaki saksılar: yığın aralarında
    pots = []
    for gx in (-.5, .5):
        # dik plastik yığınlar (arka sıra) + yatık yığın (ön)
        for (dx, dy, n, r0, r1, h) in ((-.13, .22, 7, .085, .11, .13), (.14, .25, 5, .1, .13, .15)):
            pot_stack(b, (gx + dx, dy, 0), n, r0, r1, h, SL["plastic"], 0, seg=12)
        pot_stack(b, (gx - .05, -.2, .13), 6, .09, .12, .13, SL["plastic"], 0, axis="Y", seg=12,
                  rot=Matrix.Rotation(rng.uniform(-.2, .2), 3, "Z"))
        # pişmiş toprak saksılar
        pot_stack(b, (gx + .17, -.22, 0), 5, .06, .08, .1, SL["terracotta"], rng.random(), seg=12)
    # dış uçlarda da birkaç yığın
    pot_stack(b, (-1.33, .1, 0), 4, .085, .11, .13, SL["plastic"], 0)
    pot_stack(b, (1.36, -.15, 0), 6, .06, .08, .1, SL["terracotta"], .7)
    pot_stack(b, (1.38, .2, 0), 3, .1, .13, .15, SL["plastic"], 0)
    # tablanın sağ ucunda aletler (x>0.6), orta bölge boş
    spool(b, (.88, .26, TOP), .045, .055, 0, 1.0)      # bakır
    spool(b, (1.0, .14, TOP), .04, .05, 0, .6)         # alüminyum
    spool(b, (.84, .1, TOP), .035, .045, 0, .6)
    cutter(b, (.95, -.2, TOP + .007), math.radians(150))
    scoop(b, (.72, -.33, TOP + .0), math.radians(200))
    o = mesh_obj("tezgah", b.bm)
    shade_auto(o, 50)
    for mk in (mat_concrete, mat_wood, mat_plastic, mat_terracotta, mat_metal): o.data.materials.append(mk())
    # tabla: ayrı mesh (yakın planda net doku)
    tb = B(); tmp = bmesh.new()
    box(tmp, (0, 0, TOP - TT / 2), (TW, TD, TT), SL["wood"])
    bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=.004, segments=1, affect="EDGES")
    for f in tmp.faces: f.material_index = 0
    tb.merge(tmp, 0, 1.0)
    u = mesh_obj("tezgah_ust", tb.bm)
    shade_auto(u, 50)
    u.data.materials.append(o.data.materials[1])
    return o, u


if __name__ == "__main__":
    args = sys.argv[1:] or ["build", "prev"]
    if "build" in args:
        reset(); o, u = build()
        print("tezgah tris", tri_count(o), "ust", tri_count(u), tuple(round(a, 3) for a in o.dimensions))
        # tabla: üst yüz tek ada olarak tüm dokuyu kaplasın
        smart_uv(o, 60, .004)
        smart_uv(u, 60, .01)
        bake_keep_slots(o, 1024, 12, "tezgah")
        tg = bake_keep_slots(u, 1024, 12, "tezgah_ust")
        u.material_slots[0].material.name = "wood_top"
        export_glb(f"{ASSETS}/tezgah.glb", [o, u])
    if "prev" in args:
        reset(); bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/tezgah.glb")
        preview(f"{PREV}/tezgah_1.png", samples=16, elev=22, azim=25)
        preview(f"{PREV}/tezgah_2_yakin.png", samples=16, elev=35, azim=40, dist=2.4)
        report(f"{ASSETS}/tezgah.glb")
