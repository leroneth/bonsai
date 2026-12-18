"""3D Bahçe başlangıç dosyası: uygulamanın kullandığı yol, kaide ve kamera noktaları + kaba referans modeller.
Koordinat: uygulama (x, y-yukarı, z) -> Blender (x, -z, y). Yol Blender'da +Y yönüne ilerler."""
import bpy, json, math, bmesh
from mathutils import Vector

L = json.load(open("/home/claude/blend/layout.json"))
B = lambda x, y, z: Vector((x, -z, y))          # uygulama -> Blender

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = "METRIC"; sc.unit_settings.scale_length = 1
sc.render.resolution_x, sc.render.resolution_y = 1179, 2556          # iPhone dikey
sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else sc.render.engine

def coll(name, parent=None, color=None):
    c = bpy.data.collections.new(name); (parent or sc.collection).children.link(c)
    if color: c.color_tag = color
    return c
C_PTS = coll("NOKTALAR", color="COLOR_01")
C_ENV = coll("BAHCE", color="COLOR_04")
C_REF = coll("REFERANS", color="COLOR_02")
C_CAM = coll("ONIZLEME", color="COLOR_05")

def mat(name, rgb, rough=.9, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (*rgb, 1); p.inputs["Roughness"].default_value = rough
    if alpha < 1: p.inputs["Alpha"].default_value = alpha
    m.diffuse_color = (*rgb, alpha); return m
M = {k: mat(f"REF_{k}", v) for k, v in {"cakil": (.72, .69, .63), "tas": (.55, .53, .5), "tas_koyu": (.36, .35, .33), "yosun": (.29, .38, .2),
     "bambu": (.62, .55, .34), "agac": (.27, .38, .22), "govde": (.3, .23, .18), "saksi": (.25, .35, .4), "ahsap": (.5, .38, .26), "insan": (.8, .45, .35)}.items()}

def obj(name, mesh, c, m=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, mesh); c.objects.link(o); o.location = loc
    if m: o.data.materials.append(m)
    return o
def box(name, size, loc, c, m, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = obj(name, me, c, m, loc)
    if bevel: md = o.modifiers.new("Bevel", "BEVEL"); md.width = bevel; md.segments = 2
    return o
def cyl(name, r, h, loc, c, m, seg=16, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return obj(name, me, c, m, loc)
def sphere(name, r, loc, c, m, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = obj(name, me, c, m, loc); o.scale = scale; return o
def empty(name, loc, c, kind="PLAIN_AXES", size=.15):
    o = bpy.data.objects.new(name, None); o.empty_display_type = kind; o.empty_display_size = size; o.location = loc; c.objects.link(o); return o

# ---------- yol eğrisi (uygulamadaki ile aynı) ----------
cu = bpy.data.curves.new("yol_egrisi", "CURVE"); cu.dimensions = "3D"; sp = cu.splines.new("POLY"); pts = L["curve"]
sp.points.add(len(pts) - 1)
for i, (x, z) in enumerate(pts): sp.points[i].co = (*B(x, 0.01, z), 1)
yol = bpy.data.objects.new("yol_egrisi", cu); C_REF.objects.link(yol)

# kamera yolu: kameranın duraklar arasında geçtiği çizgi (0,8 m çevresi boş kalmalı)
cu2 = bpy.data.curves.new("REF_kamera_yolu", "CURVE"); cu2.dimensions = "3D"; sp2 = cu2.splines.new("NURBS"); cp = [s["cam"] for s in L["stops"] if s["name"] != "bench"]
sp2.points.add(len(cp) - 1)
for i, c in enumerate(cp): sp2.points[i].co = (*B(*c), 1)
sp2.use_endpoint_u = True; sp2.order_u = 3
ky = bpy.data.objects.new("REF_kamera_yolu", cu2); C_REF.objects.link(ky); ky.data.materials.append(mat("REF_kamera_yolu", (.9, .3, .2)))
# girişten çelik tezgâhına giden düz kamera geçişi
_b = [x for x in L["stops"] if x["name"] == "bench"][0]
cu3 = bpy.data.curves.new("REF_kamera_tezgah", "CURVE"); cu3.dimensions = "3D"; sp3 = cu3.splines.new("POLY"); sp3.points.add(1)
sp3.points[0].co = (*B(*L["stops"][0]["cam"]), 1); sp3.points[1].co = (*B(*_b["cam"]), 1)
kt = bpy.data.objects.new("REF_kamera_tezgah", cu3); C_REF.objects.link(kt); kt.data.materials.append(ky.data.materials[0])

# ---------- zemin, basamak taşları ----------
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 18, 0)); g = bpy.context.active_object; g.name = "REF_zemin_cakil"
for c in g.users_collection: c.objects.unlink(g)
C_REF.objects.link(g); g.data.materials.append(M["cakil"])
import random; random.seed(3)
PL = L["PL"]
def at(s):
    i = min(len(pts) - 2, int(s / .25)); f = (s - i * .25) / .25; (x0, z0), (x1, z1) = pts[i], pts[i + 1]; return x0 + (x1 - x0) * f, z0 + (z1 - z0) * f
def tn(s):
    a, b = at(max(0, s - .2)), at(min(PL - .01, s + .2)); d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; return (b[0] - a[0]) / d, (b[1] - a[1]) / d
s = .3
while s < PL:
    x, z = at(s); t = tn(s); n = (-t[1], t[0]); off = math.sin(s * 2.1) * .12
    st = cyl(f"REF_basamak_{int(s*10):03d}", .25 + random.random() * .05, .09, B(x + n[0] * off, .035, z + n[1] * off), C_REF, M["tas_koyu"], seg=10)
    st.scale = (1, .85 + random.random() * .2, 1); st.rotation_euler[2] = random.random() * 3
    s += .62

# ---------- kaideler, bonsai ölçeği, arka plan ağaç vekilleri ----------
for stp in L["stops"]:
    nm = stp["name"]
    if nm == "00":
        empty("cam_00", B(*stp["cam"]), C_PTS, "ARROWS", .25); empty("look_00", B(*stp["look"]), C_PTS, "SPHERE", .12); continue
    px, py, pz = stp["ped"]; side = stp["side"]; n = stp["nrm"]; t = stp["tan"]
    pe = "bench" if nm == "bench" else f"ped_{nm}"; ce = "cam_bench" if nm == "bench" else f"cam_{nm}"
    empty(pe, B(px, py, pz), C_PTS, "CUBE", .12); empty(ce, B(*stp["cam"]), C_PTS, "ARROWS", .25)
    # kartlar uzunken kameranın geri çekilebileceği en uzak nokta (bakış yönünün tersine 1,6 m)
    cx_, cy_, cz_ = stp["cam"]; lx_, ly_, lz_ = px, py + .24, pz; dx_, dz_ = cx_ - lx_, cz_ - lz_; dl_ = math.hypot(dx_, dz_) or 1
    empty(f"REF_kamera_geri_{nm}", B(cx_ + dx_ / dl_ * 1.6, cy_ + .15, cz_ + dz_ / dl_ * 1.6), C_REF, "SINGLE_ARROW", .3)
    yaw = math.atan2(-n[1], n[0])   # kaide yolun normaline dönük
    if nm == "bench":
        top = box("REF_celik_sehpasi", (1.2, .42, .05), B(px, py - .025, pz), C_REF, M["ahsap"], .005); top.rotation_euler[2] = yaw + math.pi / 2
        for k in range(5): cyl(f"REF_celik_saksi_{k}", .045, .08, B(px + t[0] * (k - 2) * .22, py + .04, pz + t[1] * (k - 2) * .22), C_REF, M["saksi"], seg=10, r2=.035)
        fx, _, fz = stp["lamp"]; empty("fener_tezgah", B(fx, 0, fz), C_PTS, "CONE", .15); box("REF_fener_tezgah", (.2, .2, .5), B(fx, .25, fz), C_REF, M["tas"])
        for x_ in (-.52, .52):
            for z_ in (-.16, .16): cyl(f"REF_celik_ayak_{x_}_{z_}", .025, py, B(px + t[0] * x_ + n[0] * z_, py / 2, pz + t[1] * x_ + n[1] * z_), C_REF, M["ahsap"], seg=6)
        continue
    # alçak taş fener (oki-dōrō): kaidenin yol tarafında, kameraya yakın köşede; gece bu durakta yanan ışık
    fx, _, fz = stp["lamp"]; empty(f"fener_{nm}", B(fx, 0, fz), C_PTS, "CONE", .15)
    box(f"REF_fener_{nm}", (.2, .2, .5), B(fx, .25, fz), C_REF, M["tas"])
    blk = box(f"REF_kaide_{nm}", (.46, .46, py - .06), B(px, (py - .06) / 2, pz), C_REF, M["tas"], .01); blk.rotation_euler[2] = yaw
    slab = box(f"REF_kaide_tabla_{nm}", (.6, .5, .06), B(px, py - .03, pz), C_REF, M["tas_koyu"], .008); slab.rotation_euler[2] = yaw
    # bonsai ölçeği: 30 x 21 cm saksı, yaklaşık 45 cm ağaç
    pot = box(f"REF_saksi_{nm}", (.3, .21, .08), B(px, py + .04, pz), C_REF, M["saksi"], .006); pot.rotation_euler[2] = yaw
    cyl(f"REF_bonsai_govde_{nm}", .03, .24, B(px, py + .2, pz), C_REF, M["govde"], 8, r2=.015)
    sphere(f"REF_bonsai_tac_{nm}", .2, B(px, py + .36, pz), C_REF, M["agac"], (1.1, 1.0, .5))
    # kaidenin 1–3 m arkasında ağaç vekilleri (yükseklik ve hacim için)
    for k in range(2):
        off = 2 + random.random() * 1.2; al = (k - .5) * 1.8
        qx, qz = px + n[0] * side * off + t[0] * al, pz + n[1] * side * off + t[1] * al; h = 2.8 + random.random() * 1.4
        cyl(f"REF_agac_govde_{nm}_{k}", .08, h * .55, B(qx, h * .275, qz), C_REF, M["govde"], seg=8)
        sphere(f"REF_agac_tac_{nm}_{k}", 1, B(qx, h * .7, qz), C_REF, M["agac"], (1.2, 1.2, .8))

# taş fener ve ışık noktası (girişte)
x, z = at(1.2); t = tn(1.2); n = (-t[1], t[0]); lx, lz = x - n[0] * 1.3, z - n[1] * 1.3
cyl("REF_fener_govde", .08, .62, B(lx, .43, lz), C_REF, M["tas"], 8); box("REF_fener_hazne", (.3, .3, .26), B(lx, .97, lz), C_REF, M["tas"])
cyl("REF_fener_cati", .36, .22, B(lx, 1.21, lz), C_REF, M["tas"], 6, r2=.02)
empty("light_01", B(lx, .97, lz), C_PTS, "SPHERE", .1)

# çit: yolun iki yanında 4,6 m uzakta, kaba duvar
for side in (-1, 1):
    vs, fs = [], []
    s = -1.0
    while s < PL + 1:
        x, z = at(min(max(s, 0), PL - .01)); t = tn(min(max(s, 0), PL - .01)); n = (-t[1], t[0]); off = 4.6 + math.sin(s * .3) * .4
        q = B(x + n[0] * side * off, 0, z + n[1] * side * off); vs += [q, q + Vector((0, 0, 1.65))]; s += .5
    for i in range(0, len(vs) - 2, 2): fs.append((i, i + 2, i + 3, i + 1))
    me = bpy.data.meshes.new(f"REF_cit_{side}"); me.from_pydata(vs, [], fs); obj(f"REF_cit_{'sag' if side > 0 else 'sol'}", me, C_REF, M["bambu"])

# ---------- yolun sonunda, sisin içinde ev (minka): yer ve kaba hacim ----------
H = L["house"]; hx, hz = H["pos"]
ev = bpy.data.objects.new("ev", None); ev.empty_display_type = "ARROWS"; ev.empty_display_size = 2; C_PTS.objects.link(ev)
ev.location = B(hx, 0, hz); ev.rotation_euler[2] = H["rotY"]; ev.scale = (H["scale"],) * 3
def child(o): o.parent = ev; return o
for args in [("REF_ev_temel", (9.6, 6.6, .4), (0, 0, .2), M["tas"]), ("REF_ev_doseme", (9, 6, .12), (0, 0, .56), M["ahsap"]), ("REF_ev_govde", (8.6, 5.6, 2.3), (0, 0, 1.77), M["tas"]), ("REF_ev_engawa", (9, 1.1, .08), (0, -3.4, .58), M["ahsap"])]:
    nm_, sz_, loc_, m_ = args; child(box(nm_, sz_, loc_, C_REF, m_))
rv = [(-5.7, -4.2, 3.0), (5.7, -4.2, 3.0), (5.7, 4.2, 3.0), (-5.7, 4.2, 3.0), (-2.1, 0, 6.2), (2.1, 0, 6.2)]
rme = bpy.data.meshes.new("REF_ev_cati"); rme.from_pydata(rv, [], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)]); child(obj("REF_ev_cati", rme, C_REF, M["govde"]))
# yolun son 11 metresinde bambu korusu yok: ev girişten görünsün
x0, z0 = at(L["bambooClearFrom"]); empty("REF_bambu_bitis", B(x0, 0, z0), C_REF, "PLAIN_AXES", 1.5)

# insan ölçeği (1,75 m) girişte
cyl("REF_insan_175cm", .22, 1.75, B(-3.2, .875, 2.0), C_REF, M["insan"], 12)

# ---------- önizleme kameraları: uygulamanın gördüğünü gösterir ----------
markers = sc.timeline_markers
for i, stp in enumerate(L["stops"]):
    nm = stp["name"]; cd = bpy.data.cameras.new(f"kamera_{nm}"); cd.sensor_fit = "VERTICAL"; cd.angle_y = math.radians(56); cd.clip_start = .05; cd.clip_end = 400
    co = bpy.data.objects.new(f"kamera_{nm}", cd); C_CAM.objects.link(co); co.location = B(*stp["cam"])
    tgt = B(*stp["look"]) if "look" in stp else B(stp["ped"][0], stp["ped"][1] + .24, stp["ped"][2])
    d = tgt - co.location; co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    # uygulama görüntüyü kartlar için biraz yukarı kaydırır: shift_y aynısını yapar
    cd.shift_y = -.11
    mk = markers.new(f"durak {nm}", frame=i + 1); mk.camera = co
sc.camera = bpy.data.objects["kamera_00"]; sc.frame_start, sc.frame_end = 1, len(L["stops"]); sc.frame_set(2)

# ışık ve dünya (yalnızca önizleme için; dışa aktarılmaz)
sun = bpy.data.lights.new("onizleme_gunes", "SUN"); sun.energy = 3.5; so = bpy.data.objects.new("onizleme_gunes", sun); C_CAM.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(35))
w = bpy.data.worlds.new("Dunya"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.62, .72, .84, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.0

# ---------- dosya içinde okunacak not ----------
txt = bpy.data.texts.new("OKU_BENI_KISITLAR_v10.md")
txt.write(open("/home/claude/blend/KISITLAR_v10.md").read())
sc["bahce_surum"] = "v10"
for a in bpy.data.screens:
    pass
bpy.ops.wm.save_as_mainfile(filepath="/home/claude/blend/bahce_baslangic_v10.blend", compress=True)
print("saved blend")

# ayrıca GLB: noktalar ve referans (başka Blender sürümleri için yedek)
for o in C_CAM.objects: o.hide_set(False)
bpy.ops.export_scene.gltf(filepath="/home/claude/blend/bahce_baslangic_v10.glb", export_format="GLB", use_selection=False, export_yup=True, export_apply=True, export_cameras=False, export_lights=False)
print("saved glb")
