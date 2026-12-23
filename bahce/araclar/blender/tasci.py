# Taş işleri ortak yardımcıları (ajan A): torna (lathe), dışbükey kaya, kutu, yumuşatma,
# yordamsal taş/yosun malzemesi, kâğıt kafes dokusu, pişir + dışa aktar + doğrula.
# Kullanım: sys.path.insert(0, ".../araclar/blender"); from tasci import *
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from ortak import *          # noqa
import bpy, bmesh, math, random, os
import numpy as np
from mathutils import Vector, Matrix

TAU = math.tau

# ---------------------------------------------------------------- renk
def lin(h):
    """'#rrggbb' -> doğrusal RGBA"""
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1.0)

# ---------------------------------------------------------------- geometri
def obj_from_bm(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def lathe(name, prof, sides=0, per=2, nround=16, phase=0.0, mod=None):
    """prof: [(r, z), ...] alttan üste; r==0 -> kutup noktası. sides>0 ise düz kenarlı çokgen (köşe yarıçapı r),
    her kenar 'per' parçaya bölünür. mod(j, ang, t, r, z) -> (r, z): t = kenar içindeki konum (0 köşe)."""
    bm = bmesh.new(); N = sides * per if sides else nround; rings = []
    for j, (r, z) in enumerate(prof):
        if r < 1e-7:
            rings.append([bm.verts.new((0, 0, z))]); continue
        ring = []
        for i in range(N):
            if sides:
                k, t = i // per, (i % per) / per
                a0 = phase + TAU * k / sides; a1 = phase + TAU * (k + 1) / sides
                px = math.cos(a0) + (math.cos(a1) - math.cos(a0)) * t
                py = math.sin(a0) + (math.sin(a1) - math.sin(a0)) * t
                ang = math.atan2(py, px)
            else:
                t = 0.0; ang = phase + TAU * i / N; px, py = math.cos(ang), math.sin(ang)
            rr, zz = mod(j, ang, t, r, z) if mod else (r, z)
            ring.append(bm.verts.new((px * rr, py * rr, zz)))
        rings.append(ring)
    for A, B in zip(rings, rings[1:]):
        n = max(len(A), len(B))
        for i in range(n):
            if len(A) == 1:
                bm.faces.new((A[0], B[i], B[(i + 1) % n]))
            elif len(B) == 1:
                bm.faces.new((A[i], A[(i + 1) % n], B[0]))
            else:
                bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm)

def box(name, sx, sy, z0, z1, cuts=0, taper=1.0, jitter=0.0, seed=0, keep_top=True, keep_bottom=False):
    """Kutu: taban sx*sy (z0'da), üstte taper ile ölçeklenir. jitter: yan yüzeylerde elle yapılmış düzensizlik."""
    rng = random.Random(seed); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    if cuts: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        u = v.co.z + 0.5; s = 1 + (taper - 1) * u
        x, y = v.co.x * sx * s, v.co.y * sy * s; z = z0 + u * (z1 - z0)
        if jitter:
            top = abs(u - 1) < 1e-6; bot = abs(u) < 1e-6
            x += rng.uniform(-jitter, jitter); y += rng.uniform(-jitter, jitter)
            if not ((top and keep_top) or (bot and keep_bottom)): z += rng.uniform(-jitter, jitter) * 0.6
        v.co = (x, y, z)
    return obj_from_bm(name, bm)

def hull_rock(name, n, rx, ry, rz, seed, jitter=0.28, zmin=None, zmax=None, flat_deg=6, cz=0.0):
    """Dışbükey zarftan iri yüzlü kaya (Tiny Glade). zmin/zmax ile düz kesilir."""
    rng = random.Random(seed); bm = bmesh.new()
    for i in range(n):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        k = 1 - jitter * rng.random()
        bm.verts.new((d.x * rx * k, d.y * ry * k, cz + d.z * rz * k))
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    kill = list({g for g in res["geom_interior"] + res["geom_unused"] if isinstance(g, bmesh.types.BMVert)})
    if kill: bmesh.ops.delete(bm, geom=kill, context="VERTS")
    for zc, nrm in ((zmin, (0, 0, 1)), (zmax, (0, 0, -1))):
        if zc is None: continue
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, zc), plane_no=nrm, clear_inner=True)
        bnd = [e for e in bm.edges if e.is_boundary]
        if bnd: bmesh.ops.holes_fill(bm, edges=bnd, sides=0)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(flat_deg), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm)

def soften(obj, w=0.01, seg=2, ang=30, wn=True, harden=False):
    """Tiny Glade yumuşaklığı: açı sınırlı pah + düz gölgeleme + ağırlıklı normaller; uygula."""
    if w > 0:
        m = obj.modifiers.new("bev", "BEVEL"); m.width = w; m.segments = seg; m.limit_method = "ANGLE"
        m.angle_limit = math.radians(ang); m.profile = 0.5; m.miter_outer = "MITER_ARC"
        m.use_clamp_overlap = True
    for p in obj.data.polygons: p.use_smooth = True
    if wn:
        m = obj.modifiers.new("wn", "WEIGHTED_NORMAL"); m.keep_sharp = False; m.weight = 50; m.mode = "FACE_AREA"
    apply_all(obj); return obj

def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.active_object; o.name = name; o.data.name = name
    return o

def jitter_verts(obj, amt, seed, scale=6.0, zfix=None):
    """Düşük frekanslı, tutarlı (pürüzsüz) bozulma: konuma bağlı sinüs toplamı."""
    rng = random.Random(seed); ph = [rng.uniform(0, 6.28) for _ in range(9)]
    for v in obj.data.vertices:
        x, y, z = v.co
        dx = math.sin(x * scale + ph[0]) * math.cos(z * scale * 1.3 + ph[1]) + 0.5 * math.sin(y * scale * 2.1 + ph[2])
        dy = math.sin(y * scale + ph[3]) * math.cos(x * scale * 1.2 + ph[4]) + 0.5 * math.sin(z * scale * 2.3 + ph[5])
        dz = math.sin(z * scale + ph[6]) * math.cos(y * scale * 1.1 + ph[7]) + 0.5 * math.sin(x * scale * 1.9 + ph[8])
        if zfix is not None and abs(z - zfix) < 1e-5: dz = 0
        v.co = (x + dx * amt, y + dy * amt, z + dz * amt * 0.6)

def tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)

# ---------------------------------------------------------------- malzeme
def stone_mat(name, scale=3.0, light="#b9b4a8", mid="#8f8b80", dark="#77736a", stain="#6f7466", stain_amt=0.55,
              lichen=0.35, lichen_col="#cfcbb0", lichen2_col="#a7ab7e", moss_top=0.6, moss_thr=0.5, top_zmin=-9, top_zmax=99,
              moss_low=0.0, low_h=0.15, low_z0=0.0, moss_dark="#55642c", moss_bright="#9aa24f", edge=0.25,
              up_col=None, up_amt=0.0, bump=0.35, seed=0.0, rough=0.84, streak=0.0, streak_col="#6a6a5e", low_noise=0.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N.get("Principled BSDF")
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (seed * 7.31, seed * 3.17, seed * 5.71)
    L.new(tc.outputs["Object"], mp.inputs["Vector"]); vec = mp.outputs["Vector"]

    def noise(sc, det=2.0, rg=0.5, dist=0.0):
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = sc; n.inputs["Detail"].default_value = det
        n.inputs["Roughness"].default_value = rg; n.inputs["Distortion"].default_value = dist; L.new(vec, n.inputs["Vector"]); return n.outputs["Fac"]

    def noise_v(sc, stretch=8.0, det=2.0):
        mm = N.new("ShaderNodeMapping"); mm.inputs["Scale"].default_value = (stretch, stretch, 1.0)
        L.new(vec, mm.inputs["Vector"])
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = sc; n.inputs["Detail"].default_value = det
        L.new(mm.outputs["Vector"], n.inputs["Vector"]); return n.outputs["Fac"]

    def ramp(fac, stops):
        r = N.new("ShaderNodeValToRGB"); els = r.color_ramp.elements
        def col(c): return c if isinstance(c, tuple) else (lin(c) if isinstance(c, str) else (c, c, c, 1))
        els[0].position = stops[0][0]; els[0].color = col(stops[0][1])
        els[1].position = stops[-1][0]; els[1].color = col(stops[-1][1])
        for p, c in stops[1:-1]:
            e = els.new(p); e.color = col(c)
        L.new(fac, r.inputs["Fac"]); return r.outputs["Color"]

    def mr(val, a, b_, c=0.0, d=1.0, smooth=True):
        n = N.new("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP" if smooth else "LINEAR"; n.clamp = True
        n.inputs["From Min"].default_value = a; n.inputs["From Max"].default_value = b_
        n.inputs["To Min"].default_value = c; n.inputs["To Max"].default_value = d
        L.new(val, n.inputs["Value"]); return n.outputs["Result"]

    def math_(op, a, b_=None):
        n = N.new("ShaderNodeMath"); n.operation = op; n.use_clamp = op not in ("SUBTRACT",)
        for i, x in enumerate((a, b_)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]

    def mix(fac, a, b_):
        n = N.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = "MIX"; n.clamp_factor = True
        if isinstance(fac, (int, float)): n.inputs[0].default_value = fac
        else: L.new(fac, n.inputs[0])
        for i, x in ((6, a), (7, b_)):
            if isinstance(x, str): n.inputs[i].default_value = lin(x)
            elif isinstance(x, tuple): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[2]

    geo = N.new("ShaderNodeNewGeometry")
    sn = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Normal"], sn.inputs[0])
    sp = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sp.inputs[0])
    nz, pz = sn.outputs["Z"], sp.outputs["Z"]

    col = ramp(noise(scale, 3, 0.55, 0.2), [(0.32, dark), (0.5, mid), (0.7, light)])
    st = ramp(noise(scale * 2.1, 2, 0.5, 0.6), [(0.56, 0.0), (0.74, 1.0)])
    col = mix(math_("MULTIPLY", st, stain_amt), col, stain)
    if streak > 0:
        stv = mr(noise_v(scale * 0.9, 9.0), 0.45, 0.68)
        side = mr(nz, 0.5, 0.1)
        col = mix(math_("MULTIPLY", math_("MULTIPLY", stv, side), streak), col, streak_col)
    if up_amt > 0:
        col = mix(math_("MULTIPLY", mr(nz, 0.55, 0.95), up_amt), col, up_col)
    if edge > 0:
        col = mix(math_("MULTIPLY", mr(geo.outputs["Pointiness"], 0.5, 0.56), edge), col, light)
    if lichen > 0:
        gate = mr(noise(scale * 1.2, 2, 0.5), 0.45, 0.6)
        sp1 = mr(noise(scale * 7.5, 2, 0.45), 0.6, 0.66)
        col = mix(math_("MULTIPLY", math_("MULTIPLY", sp1, gate), lichen), col, lichen_col)
        sp2 = mr(noise(scale * 4.3, 2, 0.5, 0.3), 0.62, 0.68)
        col = mix(math_("MULTIPLY", sp2, lichen * 0.8), col, lichen2_col)
    # yosun maskesi
    nmask = mr(noise(scale * 1.5, 4, 0.62), moss_thr - 0.07, moss_thr + 0.05)
    zwin = math_("MULTIPLY", mr(pz, top_zmin - 0.01, top_zmin + 0.01), mr(pz, top_zmax + 0.01, top_zmax - 0.01))
    top = math_("MULTIPLY", math_("MULTIPLY", mr(nz, 0.3, 0.8), nmask), math_("MULTIPLY", zwin, moss_top))
    moss = top
    if moss_low > 0:
        low = mr(pz, low_z0 + low_h, low_z0, 0, 1)
        lmask = mr(math_("ADD", math_("MULTIPLY", noise(scale * 2.4, 4, 0.62), low_noise), math_("MULTIPLY", low, 0.5)), 0.74, 0.82)
        moss = math_("MAXIMUM", moss, math_("MULTIPLY", lmask, moss_low))
    mcol = ramp(noise(scale * 6, 3, 0.6), [(0.35, moss_dark), (0.68, moss_bright)])
    col = mix(moss, col, mcol)
    L.new(col, b.inputs["Base Color"])
    rr = N.new("ShaderNodeMapRange"); rr.clamp = True; rr.inputs["To Min"].default_value = rough; rr.inputs["To Max"].default_value = 0.97
    L.new(moss, rr.inputs["Value"]); L.new(rr.outputs["Result"], b.inputs["Roughness"])
    if bump > 0:
        h = math_("ADD", math_("MULTIPLY", noise(scale * 5, 4, 0.55), 0.6), math_("MULTIPLY", moss, math_("MULTIPLY", noise(scale * 14, 2), 1.4)))
        bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = 0.01
        L.new(h, bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

def lattice_image(name, nx=3, ny=4, size=256, bar=0.06, frame=0.09, paper="#f3e3c0", wood="#4a3424"):
    """Kâğıt kafes: açık kâğıt göz, koyu ahşap çıta. sRGB görüntü."""
    rng = np.random.default_rng(7)
    def s(hx): h = hx.lstrip("#"); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    u = (np.arange(size) + 0.5) / size; U, V = np.meshgrid(u, u)
    img = np.ones((size, size, 3)) * s(paper)
    # kâğıdın ortası biraz daha aydınlık, lif gürültüsü çok hafif
    cx = np.minimum(np.abs((U * nx) % 1 - 0.5), 0.5); cy = np.minimum(np.abs((V * ny) % 1 - 0.5), 0.5)
    img *= (1 - 0.06 * (cx + cy))[..., None]
    img *= (1 + rng.normal(0, 0.012, (size, size)))[..., None]
    fx = np.abs(((U * nx) + 0.5) % 1 - 0.5) * size / nx   # piksel uzaklık iç çıtaya
    fy = np.abs(((V * ny) + 0.5) % 1 - 0.5) * size / ny
    bw = bar * size / 2
    m = (fx < bw) | (fy < bw) | (U < frame) | (U > 1 - frame) | (V < frame) | (V > 1 - frame)
    wc = s(wood); img[m] = wc * (0.9 + 0.2 * rng.random((m.sum(), 1)))
    im = bpy.data.images.new(name, size, size, alpha=False)
    px = np.concatenate([np.clip(img, 0, 1), np.ones((size, size, 1))], axis=2).astype(np.float32)
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = f"/tmp/A_{name}.png"; im.file_format = "PNG"; im.save()
    return im

def lampwin_mat(im):
    m = bpy.data.materials.new("lampWin"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    return m

def panel_quads(name, quads):
    """quads: [(p0,p1,p2,p3)] alt-sol, alt-sağ, üst-sağ, üst-sol; her biri tam 0..1 UV."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap")
    for q in quads:
        f = bm.faces.new([bm.verts.new(p) for p in q])
        for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return obj_from_bm(name, bm)

def ring_panels(name, sides, R, z0, z1, phase=0.0, inset=0.0):
    """Çokgen ışık bölmesinin yan yüzleri (dışa bakan), köşe yarıçapı R."""
    qs = []
    for k in range(sides):
        a0 = phase + TAU * k / sides; a1 = phase + TAU * (k + 1) / sides
        p0 = (math.cos(a0) * R, math.sin(a0) * R); p1 = (math.cos(a1) * R, math.sin(a1) * R)
        # içe doğru küçült (kenarlardan)
        if inset:
            dx, dy = p1[0] - p0[0], p1[1] - p0[1]; l = math.hypot(dx, dy); ux, uy = dx / l, dy / l
            p0 = (p0[0] + ux * inset, p0[1] + uy * inset); p1 = (p1[0] - ux * inset, p1[1] - uy * inset)
        qs.append(((p1[0], p1[1], z0), (p0[0], p0[1], z0), (p0[0], p0[1], z1), (p1[0], p1[1], z1)))
    o = panel_quads(name, qs)
    # normaller dışa
    me = o.data; bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces:
        c = f.calc_center_median()
        if f.normal.dot(Vector((c.x, c.y, 0))) < 0: f.normal_flip()
    bm.to_mesh(me); bm.free()
    return o

# ---------------------------------------------------------------- pişirme
def bake2(obj, size=1024, samples=12, ao_mix=0.3, name=None, normal=False, ground=False, ao_blur=1, ao_dist=0.25):
    """ortak.bake'in numpy sürümü: renk×AO, pürüzlülük, isteğe bağlı normal. Zemin düzlemi temas AO'su için geçici eklenir."""
    sc = bpy.context.scene; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    if sc.world is None: sc.world = bpy.data.worlds.new("w")
    sc.world.light_settings.distance = ao_dist
    name = name or obj.name
    g = None
    if ground:
        bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0)); g = bpy.context.active_object; g.name = "_bakeground"
    if not obj.data.uv_layers: smart_uv(obj)
    def img(kind, cs="sRGB"):
        im = bpy.data.images.new(f"{name}_{kind}", size, size, alpha=False); im.colorspace_settings.name = cs; return im
    T = {"col": img("col"), "ao": img("ao", "Non-Color"), "rgh": img("rgh", "Non-Color")}
    if normal: T["nrm"] = img("nrm", "Non-Color")
    mats = [s.material for s in obj.material_slots if s.material]
    sc.render.bake.margin = 8
    for kind, im in T.items():
        for m in mats:
            nt = m.node_tree; t = nt.nodes.get("_bake") or nt.nodes.new("ShaderNodeTexImage"); t.name = "_bake"; t.image = im; nt.nodes.active = t
        bpy.ops.object.select_all(action="DESELECT"); obj.select_set(True); bpy.context.view_layer.objects.active = obj
        if kind == "col":
            sc.render.bake.use_pass_direct = False; sc.render.bake.use_pass_indirect = False; sc.render.bake.use_pass_color = True
            sc.cycles.samples = 4; bpy.ops.object.bake(type="DIFFUSE", margin=8); sc.cycles.samples = samples
        elif kind == "ao":
            bpy.ops.object.bake(type="AO", margin=8)
        elif kind == "rgh":
            sc.cycles.samples = 2; bpy.ops.object.bake(type="ROUGHNESS", margin=8); sc.cycles.samples = samples
        else:
            sc.cycles.samples = 4; bpy.ops.object.bake(type="NORMAL", margin=8, normal_space="TANGENT"); sc.cycles.samples = samples
    if g: bpy.data.objects.remove(g, do_unlink=True)
    c = np.empty(size * size * 4, np.float32); T["col"].pixels.foreach_get(c); c = c.reshape(size, size, 4)
    a = np.empty(size * size * 4, np.float32); T["ao"].pixels.foreach_get(a); a = a.reshape(size, size, 4)[..., 0]
    for _ in range(ao_blur):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    k = 1 - ao_mix * (1 - a)
    c[..., :3] *= k[..., None]; T["col"].pixels.foreach_set(c.ravel())
    cov = c[..., :3].sum(-1) > 0.05
    global LAST_ALBEDO
    LAST_ALBEDO = [round(float(x) * 255) for x in c[..., :3][cov].mean(0)]
    print("ALBEDO", name, LAST_ALBEDO)
    for kk, im in T.items():
        if kk == "ao": continue
        im.filepath_raw = f"/tmp/A_{name}_{kk}.png"; im.file_format = "PNG"; im.save()
    nm = bpy.data.materials.new(name + "_baked"); nm.use_nodes = True; nt = nm.node_tree; b = nt.nodes.get("Principled BSDF")
    tcn = nt.nodes.new("ShaderNodeTexImage"); tcn.image = T["col"]; nt.links.new(tcn.outputs["Color"], b.inputs["Base Color"])
    tr = nt.nodes.new("ShaderNodeTexImage"); tr.image = T["rgh"]; nt.links.new(tr.outputs["Color"], b.inputs["Roughness"])
    if normal:
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = T["nrm"]; nmn = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tn.outputs["Color"], nmn.inputs["Color"]); nt.links.new(nmn.outputs["Normal"], b.inputs["Normal"])
    return nm

QUICK = bool(os.environ.get("A_QUICK"))
LAST_ALBEDO = None

def finish(obj, matname, size, samples=12, normal=False, ao_mix=0.3, uv_angle=60, margin=0.01):
    """UV aç, pişir, malzemeyi değiştir ve adını matname yap."""
    obj.data.uv_layers.clear() if hasattr(obj.data.uv_layers, "clear") else None
    smart_uv(obj, angle=uv_angle, margin=margin)
    if QUICK: size, samples, normal = 128, 4, False
    nm = bake2(obj, size=size, samples=samples, normal=normal, ao_mix=ao_mix, name=obj.name)
    if QUICK: sys.exit(0)
    old = [s.material for s in obj.material_slots if s.material]
    for m in old: m.name = m.name + "_proc"
    nm.name = matname; replace_material(obj, nm); return nm

def verify(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    out = []
    for o in bpy.context.scene.objects:
        if o.type != "MESH": continue
        mn = Vector((1e9,) * 3); mx = -mn
        for c in o.bound_box:
            v = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, v)); mx = Vector(map(max, mx, v))
        out.append((o.name, tris(o), [round(x, 3) for x in mn], [round(x, 3) for x in mx], [s.material.name for s in o.material_slots]))
    print("VERIFY", os.path.basename(path), round(os.path.getsize(path) / 1024), "KB")
    for r in out: print("  ", r)
    return out
