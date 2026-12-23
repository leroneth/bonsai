# Yapılar (ajan B) için ek yardımcılar: duvar, çit, ev, sehpa, tezgâh betikleri kullanır.
import sys
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from ortak import *
import bpy, bmesh, math, random
from mathutils import Vector, Matrix


def srgb(h):
    """'#rrggbb' -> doğrusal RGB üçlüsü"""
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)


def mesh_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o


def box(bm, c, s, mat=0):
    """bm'ye eksen hizalı kutu ekler. c merkez, s tam boyut. Yeni yüzleri döndürür."""
    r = bmesh.ops.create_cube(bm, size=1.0)
    vs = r["verts"]
    for v in vs:
        v.co = Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    fs = list({f for v in vs for f in v.link_faces})
    for f in fs: f.material_index = mat
    return vs, fs


def set_attr(obj, name, values_per_vert):
    me = obj.data
    a = me.attributes.get(name) or me.attributes.new(name, "FLOAT", "POINT")
    a.data.foreach_set("value", values_per_vert)


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); o = bpy.context.active_object; o.name = name; o.data.name = name
    return o


def shade_auto(obj, ang=40):
    """düz/yumuşak gölgelendirme: açıya göre kenar keskinliği"""
    me = obj.data
    for p in me.polygons: p.use_smooth = True
    bm = bmesh.new(); bm.from_mesh(me)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            a = e.link_faces[0].normal.angle(e.link_faces[1].normal, 0)
            e.smooth = a < math.radians(ang)
        else:
            e.smooth = True
    bm.to_mesh(me); bm.free()


def attr_node(m, name):
    n = m.node_tree.nodes.new("ShaderNodeAttribute"); n.attribute_name = name; n.attribute_type = "GEOMETRY"; return n


def math_node(m, op, a=None, b=None, clamp=False):
    n = m.node_tree.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): n.inputs[i].default_value = x
        else: link(m, x, n.inputs[i])
    return n.outputs[0]


def mix_col(m, fac, a, b):
    n = m.node_tree.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"; n.clamp_factor = True
    for sock, val in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
        if isinstance(val, (int, float)): sock.default_value = val
        elif isinstance(val, tuple): sock.default_value = (*val, 1) if len(val) == 3 else val
        else: link(m, val, sock)
    return n.outputs[2]


def noise(m, vec=None, scale=1.0, detail=2.0, rough=.5, w=None, dims="3D"):
    n = node(m, "ShaderNodeTexNoise"); n.noise_dimensions = dims
    n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough
    if vec is not None: link(m, vec, n.inputs["Vector"])
    if w is not None:
        if isinstance(w, (int, float)): n.inputs["W"].default_value = w
        else: link(m, w, n.inputs["W"])
    return n.outputs["Fac"]


def obj_coord(m):
    return node(m, "ShaderNodeTexCoord").outputs["Object"]


def sep(m, vec):
    s = node(m, "ShaderNodeSeparateXYZ"); link(m, vec, s.inputs[0]); return s.outputs[0], s.outputs[1], s.outputs[2]


def comb(m, x, y, z):
    c = node(m, "ShaderNodeCombineXYZ")
    for i, v in enumerate((x, y, z)):
        if isinstance(v, (int, float)): c.inputs[i].default_value = v
        else: link(m, v, c.inputs[i])
    return c.outputs[0]


def periodic_noise(m, L, scale=1.0, detail=2.0, rough=.5, zmul=1.0, seed=0.0):
    """X yönünde L periyotlu (uç uca dikişsiz) gürültü: x'i çember üstüne sarar, y W olur."""
    x, y, z = sep(m, obj_coord(m))
    R = L / (2 * math.pi)
    th = math_node(m, "MULTIPLY", x, 2 * math.pi / L)
    cx = math_node(m, "MULTIPLY", math_node(m, "COSINE", th), R)
    cy = math_node(m, "MULTIPLY", math_node(m, "SINE", th), R)
    v = comb(m, cx, cy, math_node(m, "MULTIPLY", z, zmul))
    w = math_node(m, "ADD", y, seed)
    return noise(m, v, scale, detail, rough, w=w, dims="4D")


def ramp(m, fac, stops):
    """stops: [(pos, (r,g,b))]"""
    n = node(m, "ShaderNodeValToRGB"); cr = n.color_ramp
    while len(cr.elements) < len(stops): cr.elements.new(0)
    for el, (p, c) in zip(cr.elements, stops):
        el.position = p; el.color = (*c, 1)
    link(m, fac, n.inputs[0]); return n.outputs[0]


def set_base(m, col, rough=None):
    b = bsdf(m)
    if isinstance(col, tuple): b.inputs["Base Color"].default_value = (*col, 1)
    else: link(m, col, b.inputs["Base Color"])
    if rough is not None:
        if isinstance(rough, (int, float)): b.inputs["Roughness"].default_value = rough
        else: link(m, rough, b.inputs["Roughness"])


def bake_keep_slots(obj, size, samples, name, ao_mix=.3, keep=()):
    """ortak.bake ile tek doku setine pişirir; ama her malzeme yuvasını AYNI ADLA (dokuyu paylaşan) yeni bir malzemeyle değiştirir.
    keep: pişirilmeden olduğu gibi bırakılacak yuva adları (ör. 'shoji'). Bunlar pişirmede geçici olarak gri malzemeyle değiştirilir."""
    slots = [s.material for s in obj.material_slots]
    names = [mm.name for mm in slots]
    tmp = {}
    for i, mm in enumerate(slots):
        if mm.name in keep:
            t = principled("_tmpkeep%d" % i, (.8, .8, .8), .8); tmp[i] = mm; obj.material_slots[i].material = t
    nm, tg = bake(obj, size=size, samples=samples, ao_mix=ao_mix, name=name)
    slot_albedo(obj, tg["col"], names)
    for i, mm in enumerate(slots):
        if i in tmp:
            obj.material_slots[i].material = tmp[i]; continue
        nmn = names[i]; mm.name = nmn + "_proc"
        nn = nm.copy(); nn.name = nmn
        obj.material_slots[i].material = nn
    return tg


def slot_albedo(obj, im, names):
    """her malzeme yuvası için pişmiş dokudan alan ağırlıklı ortalama sRGB (0-255) yazdırır"""
    import numpy as np
    w, h = im.size; px = np.array(im.pixels[:]).reshape(h, w, 4)
    me = obj.data; uvl = me.uv_layers.active.data
    acc = {}
    for p in me.polygons:
        u = sum(uvl[i].uv.x for i in p.loop_indices) / p.loop_total; v = sum(uvl[i].uv.y for i in p.loop_indices) / p.loop_total
        c = px[min(h - 1, max(0, int(v * h))), min(w - 1, max(0, int(u * w))), :3]
        a = acc.setdefault(p.material_index, [0.0, np.zeros(3)]); a[0] += p.area; a[1] += c * p.area
    for k, (ar, cs) in sorted(acc.items()):
        print("SLOT_ALBEDO", names[k] if k < len(names) else k, [int(round(x)) for x in 255 * cs / max(ar, 1e-9)])


def report(path):
    """GLB'yi temiz sahnede yeniden içe aktarıp ad / boyut / üçgen / malzeme yazdırır."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    mn = Vector((1e9,) * 3); mx = -mn; tris = 0; mats = set()
    for o in bpy.context.scene.objects:
        if o.type != "MESH": continue
        for c in o.bound_box:
            v = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, v)); mx = Vector(map(max, mx, v))
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
        for s in o.material_slots: mats.add(s.material.name if s.material else None)
        print("  obj", o.name, len(o.data.polygons), "faces")
    print("REPORT", os.path.basename(path), "tris", tris, "KB", round(os.path.getsize(path) / 1024),
          "min", tuple(round(a, 3) for a in mn), "max", tuple(round(a, 3) for a in mx), "mats", sorted(mats, key=str))
