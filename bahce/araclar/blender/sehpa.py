# sehpa.glb — çelik/bahçe sehpası: eskimiş sedir ahşap gövde + ince taş tabla (gercek_1 esinli)
# 1.2 x 0.42 m, tabla üstü z=0.62. Malzemeler: stone, wood. Çalıştır: nice -n 10 python3 sehpa.py
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from yapi_ortak import *
from mathutils import noise as mnoise

W, D, TOP = 1.2, 0.42, 0.62
SLAB = 0.045


def mat_stone():
    m = principled("stone"); co = obj_coord(m)
    big = noise(m, co, 3.0, 3, .55)
    c = ramp(m, big, [(.3, srgb("#a29e92")), (.55, srgb("#b6b1a3")), (.75, srgb("#c6c1b4"))])
    sp = noise(m, co, 12.0, 3, .6)
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", sp, .58), 4.0, clamp=True), c, srgb("#929c58"))
    x, y, z = sep(m, co)
    edge = math_node(m, "DIVIDE", math_node(m, "SUBTRACT", TOP - .002, z), .03, clamp=True)  # kenarda koyu yaş izi
    c = mix_col(m, math_node(m, "MULTIPLY", edge, .25), c, srgb("#8a8d80"))
    set_base(m, c, .8); return m


def mat_wood():
    m = principled("wood"); co = obj_coord(m)
    x, y, z = sep(m, co)
    pv = attr_node(m, "pv").outputs["Fac"]
    # damar yönü: tahta boyuna eksen 'ax' özniteliğinde (0:x 1:z)
    ax = attr_node(m, "ax").outputs["Fac"]
    gx = noise(m, comb(m, math_node(m, "MULTIPLY", x, 1.2), math_node(m, "MULTIPLY", y, 35), math_node(m, "MULTIPLY", z, 35)), 3.0, 5, .6)
    gz = noise(m, comb(m, math_node(m, "MULTIPLY", x, 35), math_node(m, "MULTIPLY", y, 35), math_node(m, "MULTIPLY", z, 1.2)), 3.0, 5, .6)
    mf = node(m, "ShaderNodeMix"); mf.data_type = "FLOAT"; link(m, ax, mf.inputs[0]); link(m, gx, mf.inputs[2]); link(m, gz, mf.inputs[3])
    g = mf.outputs[0]
    base = ramp(m, pv, [(0, srgb("#b8987a")), (.5, srgb("#a89078")), (1, srgb("#c0b09a"))])  # sıcak sedir -> gümüşi eskimiş
    c = mix_col(m, math_node(m, "MULTIPLY", math_node(m, "SUBTRACT", g, .35), 1.5, clamp=True), srgb("#957a60"), base)
    low = math_node(m, "SUBTRACT", 1.0, math_node(m, "DIVIDE", z, .12, clamp=True), clamp=True)
    c = mix_col(m, math_node(m, "MULTIPLY", low, .4), c, srgb("#85705c"))
    set_base(m, c, .82); return m


def jitter(bm, amp, sc, seed):
    for v in bm.verts:
        p = v.co * sc + Vector((seed, seed * .7, seed * 1.3))
        v.co += Vector((mnoise.noise(p), mnoise.noise(p + Vector((5.2, 1.3, 2.7))), mnoise.noise(p + Vector((9.1, 3.3, 7.7))) * .4)) * amp


def plank(bm, c, s, pv, axis, lpv, lax, bev=.008):
    tmp = bmesh.new(); tl = tmp.verts.layers.float.new("pv"); ta = tmp.verts.layers.float.new("ax")
    vs, fs = box(tmp, c, s, 1)
    bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bev, segments=1, affect="EDGES", clamp_overlap=True)
    for f in tmp.faces: f.material_index = 1
    me = bpy.data.meshes.new("_t"); tmp.to_mesh(me); tmp.free()
    n0 = len(bm.verts); bm.from_mesh(me); bpy.data.meshes.remove(me)
    bm.verts.ensure_lookup_table()
    for v in bm.verts[n0:]: v[lpv] = pv; v[lax] = axis


def build():
    rng = random.Random(9)
    bm = bmesh.new(); lpv = bm.verts.layers.float.new("pv"); lax = bm.verts.layers.float.new("ax")
    # taş tabla (yumuşak kenarlı, hafif düzensiz)
    tmp = bmesh.new()
    box(tmp, (0, 0, TOP - SLAB / 2), (W, D, SLAB), 0)
    bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=.012, segments=2, profile=.6, affect="EDGES", clamp_overlap=True)
    bmesh.ops.subdivide_edges(tmp, edges=[e for e in tmp.edges if e.calc_length() > .2], cuts=2, use_grid_fill=True)
    jitter(tmp, .006, 3.0, 4.2)
    for v in tmp.verts:
        if v.co.z > TOP - .004: v.co.z = TOP - .0015 + mnoise.noise(v.co * 4) * .0015  # üst yüz neredeyse düz
    me = bpy.data.meshes.new("_s"); tmp.to_mesh(me); tmp.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    for f in bm.faces: f.material_index = 0
    for v in bm.verts: v[lax] = -1.0
    # ahşap gövde: 4 ayak, üst kuşak (apron), alt kayıtlar, ön/arka çıta paneli
    top_w = TOP - SLAB
    lw = .075; inx = W / 2 - .07; iny = D / 2 - .055
    for sx in (-1, 1):
        for sy in (-1, 1):
            plank(bm, (sx * inx, sy * iny, top_w / 2), (lw, lw, top_w), rng.random(), 1.0, lpv, lax, .01)
    ap_h = .1
    for sy in (-1, 1):
        plank(bm, (0, sy * (iny + .005), top_w - ap_h / 2), (2 * inx - .02, .028, ap_h), rng.random(), 0.0, lpv, lax)
        plank(bm, (0, sy * (iny - .005), .09), (2 * inx - .02, .03, .05), rng.random(), 0.0, lpv, lax)
    for sx in (-1, 1):
        plank(bm, (sx * (inx + .005), 0, top_w - ap_h / 2), (.028, 2 * iny - .02, ap_h), rng.random(), 0.0, lpv, lax)
        plank(bm, (sx * (inx - .005), 0, .09), (.03, 2 * iny - .02, .05), rng.random(), 0.0, lpv, lax)
    # alt raf: üç tahta
    for k in (-1, 0, 1):
        plank(bm, (0, k * .105, .125), (2 * inx - .03, .095, .022), rng.random(), 0.0, lpv, lax)
    # hafif eğrilik / yaşlılık
    for v in bm.verts:
        if v[lax] >= 0 and v.co.z < top_w + .001:
            p = v.co * 2.5 + Vector((1.1, 2.2, 3.3))
            v.co += Vector((mnoise.noise(p), mnoise.noise(p + Vector((4, 4, 4))), 0)) * .003
    o = mesh_obj("sehpa", bm)
    shade_auto(o, 45)
    o.data.materials.append(mat_stone()); o.data.materials.append(mat_wood())
    return o


if __name__ == "__main__":
    args = sys.argv[1:] or ["build", "prev"]
    if "build" in args:
        reset(); o = build(); print("sehpa tris", tri_count(o), tuple(round(a, 3) for a in o.dimensions))
        smart_uv(o, 60, .01)
        bake_keep_slots(o, 512, 12, "sehpa")
        export_glb(f"{ASSETS}/sehpa.glb", [o])
    if "prev" in args:
        reset(); bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/sehpa.glb")
        preview(f"{PREV}/sehpa_1.png", samples=16, elev=20, azim=30)
        report(f"{ASSETS}/sehpa.glb")
