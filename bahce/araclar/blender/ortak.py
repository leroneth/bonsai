# Ortak Blender yardımcıları (bpy 5.x, arayüzsüz). Bütün varlık betikleri bunu kullanır.
# Kullanım:  import sys; sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender"); from ortak import *
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

ASSETS = "/home/claude/bonsai-repo/bahce/assets"
PREV = "/home/claude/onizleme"
os.makedirs(PREV, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"; sc.unit_settings.scale_length = 1.0
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    return sc

def principled(name, color=(.8, .8, .8), rough=.8, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m

def link(m, a, b):
    m.node_tree.links.new(a, b)

def bsdf(m):
    return m.node_tree.nodes.get("Principled BSDF")

def node(m, kind, **props):
    n = m.node_tree.nodes.new(kind)
    for k, v in props.items():
        if k.startswith("in_"):
            n.inputs[k[3:]].default_value = v
        else:
            setattr(n, k, v)
    return n

def apply_all(obj):
    bpy.context.view_layer.objects.active = obj
    for md in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)

def smart_uv(obj, angle=66, margin=.02):
    bpy.context.view_layer.objects.active = obj; obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT"); obj.select_set(False)

def bake(obj, size=1024, samples=24, ao_mix=.3, name=None, normal=False, keep_alpha=False, ao_dist=.25):
    """Yordamsal malzemeyi dokuya pişirir: temel renk (AO ile hafifçe koyulaştırılmış), pürüzlülük, istenirse normal.
    Sonra nesnenin malzemesini görüntü dokulu basit bir Principled ile değiştirir. Her malzeme yuvası ayrı pişirilmez:
    nesnenin TEK bir UV düzeni ve TEK hedef doku seti vardır (çok malzemeli nesnede yuvalar aynı dokuyu paylaşır)."""
    sc = bpy.context.scene; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    if sc.world is None: sc.world = bpy.data.worlds.new("w")
    sc.world.light_settings.distance = ao_dist  # AO yalnızca yakın girintileri koyulaştırsın (zemin düzlemi bütün yüzü karartmasın)
    name = name or obj.name
    if not obj.data.uv_layers: smart_uv(obj)
    imgs = {}
    def img(kind, colorspace="sRGB"):
        im = bpy.data.images.new(f"{name}_{kind}", size, size, alpha=keep_alpha and kind == "col")
        im.colorspace_settings.name = colorspace; imgs[kind] = im; return im
    targets = {"col": img("col"), "ao": img("ao", "Non-Color"), "rgh": img("rgh", "Non-Color")}
    if normal: targets["nrm"] = img("nrm", "Non-Color")
    mats = [s.material for s in obj.material_slots if s.material]
    for kind, im in targets.items():
        for m in mats:
            nt = m.node_tree; t = nt.nodes.get("_bake") or nt.nodes.new("ShaderNodeTexImage"); t.name = "_bake"; t.image = im; nt.nodes.active = t
        bpy.ops.object.select_all(action="DESELECT"); obj.select_set(True); bpy.context.view_layer.objects.active = obj
        if kind == "col":
            sc.render.bake.use_pass_direct = False; sc.render.bake.use_pass_indirect = False; sc.render.bake.use_pass_color = True
            bpy.ops.object.bake(type="DIFFUSE", margin=8)
        elif kind == "ao":
            bpy.ops.object.bake(type="AO", margin=8)
        elif kind == "rgh":
            bpy.ops.object.bake(type="ROUGHNESS", margin=8)
        else:
            bpy.ops.object.bake(type="NORMAL", margin=8, normal_space="TANGENT")
    # renk × AO (hafif): Tiny Glade'deki yumuşak köşe koyuluğu
    col, ao = targets["col"], targets["ao"]
    cp, ap = list(col.pixels), list(ao.pixels)
    for i in range(0, len(cp), 4):
        k = 1 - ao_mix * (1 - ap[i])
        cp[i] *= k; cp[i + 1] *= k; cp[i + 2] *= k
    col.pixels = cp
    for k, im in targets.items():
        if k == "ao": continue
        im.filepath_raw = f"/tmp/{name}_{k}.png"; im.file_format = "PNG"; im.save()
    # kontrol: kaplanan alanın ortalama rengi (sRGB 0-255). Taş ~170-190, sıva ~220-235, ahşap ~120-150 olmalı
    px = list(col.pixels); n = 0; acc = [0, 0, 0]
    for i in range(0, len(px), 4 * 7):
        if px[i] + px[i + 1] + px[i + 2] > .05: n += 1; acc[0] += px[i]; acc[1] += px[i + 1]; acc[2] += px[i + 2]
    if n: print("ALBEDO", name, [round(255 * a / n) for a in acc])
    # yeni sade malzeme
    nm = bpy.data.materials.new(name + "_baked"); nm.use_nodes = True; nt = nm.node_tree; b = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new("ShaderNodeTexImage"); tc.image = col; nt.links.new(tc.outputs["Color"], b.inputs["Base Color"])
    tr = nt.nodes.new("ShaderNodeTexImage"); tr.image = targets["rgh"]; nt.links.new(tr.outputs["Color"], b.inputs["Roughness"])
    if normal:
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = targets["nrm"]; nm_ = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(tn.outputs["Color"], nm_.inputs["Color"]); nt.links.new(nm_.outputs["Normal"], b.inputs["Normal"])
    return nm, targets

def replace_material(obj, newmat):
    obj.data.materials.clear(); obj.data.materials.append(newmat)

def export_glb(path, objs, jpeg=True):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
        export_image_format="JPEG" if jpeg else "AUTO", export_jpeg_quality=86, export_materials="EXPORT", export_normals=True, export_texcoords=True, export_tangents=False)
    print("GLB", path, round(os.path.getsize(path) / 1024), "KB")

def preview(path, target=None, dist=None, res=(640, 480), samples=24, elev=22, azim=35, sun=True):
    """Hızlı ön izleme: sıcak alçak güneş + açık gök, nesnenin çevresine otomatik kadraj. Cycles CPU, düşük örnek."""
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception: pass
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.film_transparent = False
    w = sc.world or bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes.get("Background"); bg.inputs[0].default_value = (.78, .84, .9, 1); bg.inputs[1].default_value = .9
    if sun and not bpy.data.objects.get("_sun"):
        ld = bpy.data.lights.new("_sun", "SUN"); ld.energy = 3.2; ld.color = (1, .93, .82); ld.angle = math.radians(4)
        so = bpy.data.objects.new("_sun", ld); sc.collection.objects.link(so); so.rotation_euler = (math.radians(55), 0, math.radians(-40))
    if not bpy.data.objects.get("_ground"):
        bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.active_object; g.name = "_ground"; g.data.materials.append(principled("_g", (.55, .52, .45), .95))
    objs = [o for o in sc.objects if o.type == "MESH" and not o.name.startswith("_")] if target is None else target
    mn = Vector((1e9, 1e9, 1e9)); mx = -mn
    for o in objs:
        for c in o.bound_box:
            v = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, v)); mx = Vector(map(max, mx, v))
    ctr = (mn + mx) / 2; r = (mx - mn).length / 2
    d = dist or r * 2.6
    cam = bpy.data.objects.get("_cam")
    if not cam:
        cd = bpy.data.cameras.new("_cam"); cam = bpy.data.objects.new("_cam", cd); sc.collection.objects.link(cam)
    cam.data.lens = 50
    e, a = math.radians(elev), math.radians(azim)
    cam.location = ctr + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d
    dirv = ctr - cam.location; cam.rotation_euler = dirv.to_track_quat("-Z", "Y").to_euler(); sc.camera = cam
    sc.render.filepath = path; sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True); print("PREVIEW", path)

def bevel_mod(obj, w=.01, seg=2, limit="ANGLE", ang=40):
    m = obj.modifiers.new("bev", "BEVEL"); m.width = w; m.segments = seg; m.limit_method = limit
    if limit == "ANGLE": m.angle_limit = math.radians(ang)
    return m

def displace_noise(obj, strength=.01, scale=.3, name="tex"):
    tex = bpy.data.textures.new(name, "CLOUDS"); tex.noise_scale = scale
    m = obj.modifiers.new("disp", "DISPLACE"); m.texture = tex; m.strength = strength; m.texture_coords = "GLOBAL"
    return m

def decimate(obj, ratio):
    m = obj.modifiers.new("dec", "DECIMATE"); m.ratio = ratio; return m

def tri_count(obj):
    dg = bpy.context.evaluated_depsgraph_get(); me = obj.evaluated_get(dg).to_mesh(); n = sum(len(p.vertices) - 2 for p in me.polygons); obj.evaluated_get(dg).to_mesh_clear(); return n
