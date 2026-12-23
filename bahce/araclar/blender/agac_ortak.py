# Arka plan ağaçları için ortak yardımcılar (ajan E). ortak.py'nin üstüne kurulur.
# - Dokular numpy/PIL ile yordamsal üretilir (tekrarlanabilir, sabit tohum): kabuk (döşenir) + yaprak atlası.
# - Yaprak atlası 512x512: üst yarı (v 0.5..1) = opak, yatayda döşenen yaprak dokusu (öbek yüzeyleri için),
#   alt yarı (v 0..0.5) = iki adet alfa kesikli yaprak kartı (sol/sağ) — öbek kenarlarını kırmak için.
# - AO + tepe/iç koyuluğu köşe rengine (COLOR_0) yazılır; malzeme: faktör × köşe rengi × doku.
import sys, math, random, os
sys.path.insert(0, "/home/claude/bonsai-repo/bahce/araclar/blender")
from ortak import *
import bpy, bmesh
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

TEX = "/tmp/agacE_tex"; os.makedirs(TEX, exist_ok=True)

# ---------------------------------------------------------------- dokular
def pnoise(h, w, sx, sy, seed):
    """Döşenebilir gürültü (FFT süzgeçli). sx, sy: geçen frekans genişliği (küçük = iri desen)."""
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.normal(size=(h, w)))
    fy = np.fft.fftfreq(h)[:, None] * h; fx = np.fft.fftfreq(w)[None, :] * w
    f *= np.exp(-(fx / sx) ** 2 - (fy / sy) ** 2)
    n = np.real(np.fft.ifft2(f)); n -= n.min(); n /= n.max() + 1e-9
    return n

def hex2(c):
    c = c.lstrip("#"); return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def ramp(t, cols):
    """t: 0..1 dizisi; cols: [(konum, '#hex'), ...]"""
    t = np.clip(t, 0, 1); out = np.zeros(t.shape + (3,))
    for (p0, c0), (p1, c1) in zip(cols[:-1], cols[1:]):
        m = (t >= p0) & (t <= p1); k = ((t - p0) / max(p1 - p0, 1e-6))[..., None]
        out[m] = (hex2(c0) * (1 - k) + hex2(c1) * k)[m]
    return out

def bark_texture(kind, seed=1, size=512):
    """kind: sedir (kırmızımsı lifli), cam (koyu plakalı), akcaagac (düz gri-kahve)."""
    H = W = size
    if kind == "sedir":
        fib = pnoise(H, W, 40, 2.5, seed)                       # dikey uzun lifler
        fine = pnoise(H, W, 90, 6, seed + 1)
        big = pnoise(H, W, 3, 2, seed + 2)
        t = .55 * fib + .25 * fine + .2 * big
        t = (t - t.min()) / (t.max() - t.min())
        col = ramp(t, [(0, "#3e2418"), (.35, "#6b3f2a"), (.65, "#8e5a3e"), (1, "#b58060")])
        # ince koyu yarıklar
        crack = pnoise(H, W, 60, 1.5, seed + 3); col *= (1 - .45 * np.clip((crack - .62) * 6, 0, 1))[..., None]
    elif kind == "cam":
        plates = pnoise(H, W, 10, 5, seed)
        cr = np.abs(pnoise(H, W, 12, 4, seed + 1) - .5) * 2      # sırt çizgileri = çatlak
        fine = pnoise(H, W, 80, 40, seed + 2)
        t = .6 * plates + .4 * fine
        col = ramp(t, [(0, "#2e2a26"), (.4, "#4d4239"), (.7, "#6e5b4b"), (1, "#8d7865")])
        col *= (1 - .7 * np.clip((.16 - cr) * 9, 0, 1))[..., None]
    else:  # akcaagac
        a = pnoise(H, W, 6, 3, seed); b = pnoise(H, W, 60, 20, seed + 1); s = pnoise(H, W, 40, 3, seed + 2)
        t = .5 * a + .3 * b + .2 * s
        col = ramp(t, [(0, "#4a4540"), (.45, "#6c645a"), (.8, "#857b6e"), (1, "#9a9082")])
    img = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))
    p = f"{TEX}/bark_{kind}.jpg"; img.save(p, quality=84); return p

def _leaf_poly(shape, x, y, a, s):
    """Tek yaprak/iğne öbeği poligon listesi (SS piksel). a: yön (radyan, 0 = yukarı)."""
    polys = []
    def ell(cx, cy, ang, L, Wd, n=8):
        ca, sa = math.cos(ang), math.sin(ang); pts = []
        for i in range(n):
            t = 2 * math.pi * i / n; ex = math.sin(t) * Wd / 2; ey = (math.cos(t) * .5 + .5) * L  # taban (cx,cy)'de
            pts.append((cx + ex * ca + ey * sa, cy + ex * sa - ey * ca))
        return pts
    if shape == "maple":
        for k in range(5):
            polys.append(ell(x, y, a + (k - 2) * .55, s * (1 - abs(k - 2) * .18), s * .38, 7))
    elif shape == "pine":
        for k in range(9):
            aa = a + (k - 4) * .12 + random.uniform(-.05, .05)
            polys.append(ell(x, y, aa, s * random.uniform(.8, 1.1), max(2.2, s * .07), 4))
    elif shape == "cedar":
        polys.append(ell(x, y, a, s, s * .32, 6))
        for k in (-1, 1):
            polys.append(ell(x + math.sin(a) * s * .4, y - math.cos(a) * s * .4, a + k * .7, s * .6, s * .22, 5))
    elif shape == "box":
        polys.append(ell(x, y, a, s, s * .62, 8))
    elif shape == "azalea":
        polys.append(ell(x, y, a, s, s * .45, 8))
    return polys

def leaf_atlas(name, shape, palette, seed=3, leaf_px=10, core_density=1.0, spray_density=1.0, neutral=False, twig="#3b2e22", core_base=.3):
    """512 atlas. palette: [(r,g,b) 0..1] koyudan açığa. neutral=True ise gri tonlu (malzeme faktörü renk verir)."""
    random.seed(seed); SS = 2; W = 512 * SS
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    pal = [np.array(c) for c in palette]
    def pick(t):  # t 0..1 → renk
        t = min(max(t, 0), .999) * (len(pal) - 1); i = int(t); k = t - i
        c = pal[i] * (1 - k) + pal[min(i + 1, len(pal) - 1)] * k
        return tuple(int(v * 255) for v in c) + (255,)
    s0 = leaf_px * SS
    # --- üst yarı: opak çekirdek dokusu (yatayda döşenir)
    base = pick(core_base); d.rectangle([0, 0, W, W // 2], fill=base)
    n = int(W * (W // 2) / (s0 * s0) * 1.6 * core_density)
    for i in range(n):
        x = random.uniform(0, W); y = random.uniform(0, W // 2); a = random.uniform(-math.pi, math.pi)
        t = core_base + (1 - core_base) * random.betavariate(2.2, 1.8) * (.55 + .45 * i / n)  # sonradan çizilenler (üstte) daha açık
        c = pick(t)
        for dx in (-W, 0, W):
            for pg in _leaf_poly(shape, x + dx, y, a, s0 * random.uniform(.8, 1.25)):
                d.polygon(pg, fill=c)
    d.rectangle([0, W // 2, W, W], fill=(0, 0, 0, 0))  # taşanları sil
    # --- alt yarı: iki kart (fan şeklinde dal ucu)
    for k in range(2):
        x0 = k * W // 2; cx = x0 + W // 4; by = W - 6; R = W // 2 - 20
        sp = Image.new("RGBA", (W // 2, W // 2), (0, 0, 0, 0)); ds = ImageDraw.Draw(sp)
        ox, oy = W // 4, W // 2 - 6
        # dalcıklar
        tips = []
        for j in range(7):
            ang = (j - 3) / 3 * 1.0 + random.uniform(-.12, .12); L = R * random.uniform(.6, .95)
            pts = [(ox, oy)]; px, py = ox, oy
            for st in range(4):
                aa = ang + random.uniform(-.15, .15); px += math.sin(aa) * L / 4 * .62; py -= math.cos(aa) * L / 4; pts.append((px, py))
            tips.append(pts)
            ds.line(pts, fill=tuple(int(v * 255) for v in hex2(twig)) + (255,), width=max(2, SS * 2))
        nl = int(800 * spray_density)
        for i in range(nl):
            br = random.choice(tips); u = random.random() ** .7
            seg = min(int(u * (len(br) - 1)), len(br) - 2); f = u * (len(br) - 1) - seg
            x = br[seg][0] * (1 - f) + br[seg + 1][0] * f + random.gauss(0, s0 * 1.3)
            y = br[seg][1] * (1 - f) + br[seg + 1][1] * f + random.gauss(0, s0 * 1.3)
            a = math.atan2(x - ox, oy - y) + random.uniform(-.9, .9)
            t = .2 + .8 * u * random.uniform(.6, 1.15)
            ps = _leaf_poly(shape, x, y, a, s0 * random.uniform(.85, 1.25))
            if any(q[0] < 6 or q[0] > W // 2 - 6 or q[1] < 6 or q[1] > W // 2 - 2 for pg in ps for q in pg): continue
            for pg in ps: ds.polygon(pg, fill=pick(t))
        img.alpha_composite(sp, (x0, W // 2))
    img = img.resize((512, 512), Image.LANCZOS)
    a = np.array(img).astype(np.float32) / 255
    # alfa: keskin kesik için 0.5 eşik etrafında sertleştir; boş piksellerin rengini ortalama yaprak rengiyle doldur (mip haresi olmasın)
    al = a[..., 3]; mean = (a[..., :3] * al[..., None]).sum((0, 1)) / max(al.sum(), 1)
    rgb = a[..., :3] / np.maximum(al[..., None], 1e-3)
    rgb = np.where(al[..., None] > .02, rgb, mean)
    # renkli kenar taşması: alfası düşük piksellere bulanık renk
    blur = np.array(Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))) / 255
    rgb = np.where(al[..., None] > .3, rgb, blur)
    al = np.clip((al - .5) * 3 + .5, 0, 1); al[:256, :] = 1.0
    if neutral:
        lum = rgb @ np.array([.3, .59, .11]); rgb = np.stack([lum] * 3, -1)
    out = np.concatenate([rgb, al[..., None]], -1)
    im = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), "RGBA")
    im = im.quantize(96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert("RGBA")
    p = f"{TEX}/{name}_leaf.png"; im.save(p, optimize=True)
    q = np.array(im).astype(float); top = q[:256].reshape(-1, 4)[:, :3].mean(0); sp = q[256:].reshape(-1, 4); sp = sp[sp[:, 3] > 128][:, :3].mean(0)
    print("ALBEDO", name, "core", top.astype(int).tolist(), "cards", sp.astype(int).tolist()); return p

# ---------------------------------------------------------------- geometri
def tube(bm, pts, radii, sides=8, uv_m=1.2, lobes=None, jitter=0.0, close_tip=True, seed=0):
    """Yol boyunca konik tüp. pts: Vector listesi, radii: aynı uzunlukta. UV: u çevre, v uzunluk (metre/uv_m).
    lobes(i, theta) → yarıçap çarpanı (kök payandaları için). Döndürür: oluşturulan yüzler."""
    rnd = random.Random(seed); uvl = bm.loops.layers.uv.verify()
    n = len(pts); T = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
    up = Vector((0, 0, 1)) if abs(T[0].z) < .95 else Vector((1, 0, 0))
    N = (up - T[0] * up.dot(T[0])).normalized(); rings = []; vacc = [0.0]
    for i in range(1, n): vacc.append(vacc[-1] + (pts[i] - pts[i - 1]).length)
    circ = 2 * math.pi * max(radii[0], .02); urep = max(1, round(circ / uv_m))
    for i in range(n):
        if i > 0:  # paralel taşıma
            N = (N - T[i] * N.dot(T[i])).normalized()
        B = T[i].cross(N); ring = []
        for j in range(sides):
            th = 2 * math.pi * j / sides; r = radii[i] * (lobes(i, th) if lobes else 1) * (1 + rnd.uniform(-jitter, jitter))
            ring.append(bm.verts.new(pts[i] + (N * math.cos(th) + B * math.sin(th)) * r))
        rings.append(ring)
    faces = []
    for i in range(n - 1):
        for j in range(sides):
            j2 = (j + 1) % sides
            f = bm.faces.new((rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j])); faces.append(f)
            us = [j / sides * urep, (j + 1) / sides * urep, (j + 1) / sides * urep, j / sides * urep]
            vs = [vacc[i] / uv_m, vacc[i] / uv_m, vacc[i + 1] / uv_m, vacc[i + 1] / uv_m]
            for l, u, v in zip(f.loops, us, vs): l[uvl].uv = (u, v)
            f.smooth = True
    if close_tip:
        tip = bm.verts.new(pts[-1] + T[-1] * radii[-1] * 1.5)
        for j in range(sides):
            f = bm.faces.new((rings[-1][j], rings[-1][(j + 1) % sides], tip)); f.smooth = True; faces.append(f)
            for l in f.loops: l[uvl].uv = (j / sides * urep, vacc[-1] / uv_m + .1)
    return faces

def path_curve(p0, d0, length, segs, bend=Vector((0, 0, 0)), wobble=.0, seed=0, gravity=0.0):
    """Başlangıç p0, yön d0, uzunluk; bend: segment başına yön değişimi, wobble: rastgele kıvrım, gravity: aşağı sarkma."""
    rnd = random.Random(seed); pts = [p0.copy()]; d = d0.normalized(); step = length / segs
    for i in range(segs):
        d = (d + bend + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * wobble + Vector((0, 0, -gravity))).normalized()
        pts.append(pts[-1] + d * step)
    return pts

def mesh_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def blob(bm, center, size, seg=10, rings=7, lump=.18, lump_f=1.4, flat_bottom=0.0, seed=0, droop=0.0, rot=0.0):
    """Topak: deforme UV küre. size=(sx,sy,sz) yarıçaplar. flat_bottom: alt yarıyı bastır (0..1). droop: uçları sarkıt."""
    off = Vector((seed * 13.1, seed * 7.7, seed * 3.3)); verts = []; uvl = bm.loops.layers.uv.verify()
    cr, sr = math.cos(rot), math.sin(rot)
    grid = []
    for i in range(rings + 1):
        ph = math.pi * i / rings  # 0 tepe
        row = []
        for j in range(seg if 0 < i < rings else 1):
            th = 2 * math.pi * j / seg + (math.pi / seg if i % 2 else 0)
            v = Vector((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph)))
            k = 1 + lump * noise.noise(v * lump_f + off) * 2.2
            p = Vector((v.x * size[0] * k, v.y * size[1] * k, v.z * size[2] * k))
            if p.z < 0: p.z *= (1 - flat_bottom)
            p.z -= droop * (p.x * p.x + p.y * p.y) / max(size[0], size[1])
            p = Vector((p.x * cr - p.y * sr, p.x * sr + p.y * cr, p.z))
            row.append(bm.verts.new(center + p))
        grid.append(row)
    faces = []
    for i in range(rings):
        a, b = grid[i], grid[i + 1]
        if len(a) == 1:
            for j in range(seg): faces.append(bm.faces.new((a[0], b[(j + 1) % seg], b[j])))
        elif len(b) == 1:
            for j in range(seg): faces.append(bm.faces.new((a[j], a[(j + 1) % seg], b[0])))
        else:
            for j in range(seg):
                if i % 2 == 0:  # kaydırılmış halkalar: üçgen şerit
                    faces.append(bm.faces.new((a[j], a[(j + 1) % seg], b[j])))
                    faces.append(bm.faces.new((a[(j + 1) % seg], b[(j + 1) % seg], b[j])))
                else:
                    faces.append(bm.faces.new((a[j], b[(j + 1) % seg], b[j])))
                    faces.append(bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg])))
    for f in faces: f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    # güvence: dışa bakmıyorsa çevir
    if sum((f.calc_center_median() - center).dot(f.normal) for f in faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=faces)
    return faces

def spherical_uv(bm, faces, center, height, density=150):
    """Öbek yüzeyleri için atlasın üst yarısına küresel izdüşüm (yatayda döşenir, dikiş yok)."""
    uvl = bm.loops.layers.uv.verify()
    zs = [v.co.z for f in faces for v in f.verts]; z0, z1 = min(zs), max(zs)
    rad = max(max((Vector((v.co.x - center.x, v.co.y - center.y, 0))).length for f in faces for v in f.verts), .1)
    dv = .46 * 512 / max(z1 - z0, .05)          # dikey px/m; yatayı buna eşitle (çizgilenme olmasın)
    k = max(1, round(2 * math.pi * rad * .75 * dv / 512))
    for f in faces:
        us = []
        for l in f.loops:
            p = l.vert.co - center; us.append((math.atan2(p.y, p.x) / (2 * math.pi)) % 1.0)
        m = max(us)
        us = [u + 1 if m - u > .5 else u for u in us]
        for l, u in zip(f.loops, us):
            v = .5 + .02 + .46 * (l.vert.co.z - z0) / max(z1 - z0, .01)
            l[uvl].uv = (u * k, v)

def metaball_blob(balls, res=.12, target_tris=400, name="mb"):
    """balls: [(Vector merkez, yarıçap, (sx,sy,sz))]. Kaynaşmış pürüzsüz bir hacim mesh'i döndürür (ayrı nesne)."""
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = .6
    ob = bpy.data.objects.new(name, mb); bpy.context.scene.collection.objects.link(ob)
    for c, r, s in balls:
        e = mb.elements.new(); e.type = "ELLIPSOID"; e.co = c; e.radius = r; e.size_x, e.size_y, e.size_z = s
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob); mo = bpy.data.objects.new(name + "_m", me)
    bm_ = bmesh.new(); bm_.from_mesh(me); bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces); bm_.to_mesh(me); bm_.free(); bpy.context.scene.collection.objects.link(mo)
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    if tris > target_tris:
        d = mo.modifiers.new("dec", "DECIMATE"); d.ratio = target_tris / tris
        bpy.context.view_layer.objects.active = mo; bpy.ops.object.modifier_apply(modifier="dec")
    for p in mo.data.polygons: p.use_smooth = True
    return mo

def append_obj_to_bm(bm, ob):
    me = ob.data; me.transform(ob.matrix_world); n0 = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    fs = [bm.faces[i] for i in range(n0, len(bm.faces))]; bpy.data.objects.remove(ob); return fs

def cards_on(bm, faces, center, count, size, seed=0, out=.55, tilt=.35, up_bias=.3, sprite=None, min_z=-1e9, aspect=1.0, double=True):
    """Öbek yüzeyine radyal yaprak kartları. Kart tabanı yüzeyin içinde (1-out), uç kısmı dışarı taşar.
    Döndürür: kart köşeleri (BMVert listesi)."""
    rnd = random.Random(seed); uvl = bm.loops.layers.uv.verify()
    areas = [f.calc_area() for f in faces]; tot = sum(areas); res = []
    tries = 0
    made = 0
    while made < count and tries < count * 4:
        tries += 1
        r = rnd.uniform(0, tot); acc = 0
        for f, a in zip(faces, areas):
            acc += a
            if acc >= r: break
        vs = [v.co for v in f.verts]; w = [rnd.random() for _ in vs]; s = sum(w); p = sum((v * (wi / s) for v, wi in zip(vs, w)), Vector())
        if p.z < min_z: continue
        n = ((p - center).normalized() * .6 + f.normal * .4)
        n = (n + Vector((0, 0, up_bias))).normalized()
        t = n.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))).normalized()
        n2 = (n + t.cross(n) * rnd.uniform(-tilt, tilt)).normalized()
        made += 1
        L = size * rnd.uniform(.75, 1.25); Wd = L * rnd.uniform(.9, 1.1) * aspect
        base = p - n2 * L * (1 - out)
        q = [base - t * Wd / 2, base + t * Wd / 2, base + t * Wd / 2 + n2 * L, base - t * Wd / 2 + n2 * L]
        sp = sprite if sprite is not None else rnd.randint(0, 1)
        u0 = .5 * sp
        uvs = [(u0 + .005, 0.005), (u0 + .495, .005), (u0 + .495, .495), (u0 + .005, .495)]
        if rnd.random() < .5: uvs = [uvs[1], uvs[0], uvs[3], uvs[2]]
        for side in ((0, 1, 2, 3), (1, 0, 3, 2)) if double else ((0, 1, 2, 3),):
            vv = [bm.verts.new(q[i]) for i in side]
            fc = bm.faces.new(vv); fc.smooth = True
            for l, i in zip(fc.loops, side): l[uvl].uv = uvs[i]
            res += vv
    return res

class Leaves:
    """Yaprak mesh'i kurucu: öbekler (opak doku bölgesi) + kartlar; özel normaller öbek merkezinden dışa."""
    def __init__(self):
        self.bm = bmesh.new(); self.bm.loops.layers.uv.verify(); self.targets = []  # (BMVert, merkez, karışım)
    def blob(self, center, size, blend=.45, density=150, **kw):
        fs = blob(self.bm, center, size, **kw); spherical_uv(self.bm, fs, center, size[2], density)
        for f in fs:
            for v in f.verts: self.targets.append((v, center, blend))
        return fs
    def meta(self, balls, center, res=.12, tris=400, blend=.45, density=150, name="mb"):
        ob = metaball_blob(balls, res, tris, name); fs = append_obj_to_bm(self.bm, ob)
        spherical_uv(self.bm, fs, center, 1, density)
        for f in fs:
            for v in f.verts: self.targets.append((v, center, blend))
        return fs
    def cards(self, faces, center, count, size, blend=1.0, **kw):
        vv = cards_on(self.bm, faces, center, count, size, **kw)
        for v in vv: self.targets.append((v, center, blend))
        return vv
    def build(self, name):
        bm = self.bm; bm.verts.index_update(); bm.faces.index_update()
        cards = set(v.index for v, c, b in self.targets if b >= 1.0)
        core_faces = [f.index for f in bm.faces if not any(v.index in cards for v in f.verts)]
        tg = {}
        for v, c, b in self.targets: tg[v.index] = ((v.co - c).normalized(), b)
        ob = mesh_obj(name, bm)
        def fn(i, co, cn):
            if i not in tg: return None
            d, b = tg[i]; return (cn * (1 - b) + d * b).normalized()
        set_custom_normals(ob, fn)
        # yalnız öbek yüzeylerinden oluşan örtücü (AO için; kartlar AO'yu kirletmesin)
        b2 = bmesh.new(); b2.from_mesh(ob.data); b2.faces.ensure_lookup_table(); keep = set(core_faces)
        bmesh.ops.delete(b2, geom=[f for f in b2.faces if f.index not in keep], context="FACES")
        self.core = mesh_obj(name + "_core", b2)
        return ob

# ---------------------------------------------------------------- köşe rengi (AO)
def vertex_ao(obj, occluders, rays=14, dist=1.6, base=.32, top_light=.18, height_range=None, inner=None, seed=0, extra=None):
    """obj'nin köşelerine 'Col' (FLOAT_COLOR, nokta) yazar: hemisfer AO (occluders'a karşı) + yukarı bakan açık + yükseklik."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    for o in occluders:
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me2 = me.copy(); me2.transform(o.matrix_world)
        bm.from_mesh(me2); bpy.data.meshes.remove(me2)
    bvh = BVHTree.FromBMesh(bm); bm.free()
    dirs = []
    for i in range(rays):  # fibonacci küre
        z = 1 - (i + .5) / rays * 2; r = math.sqrt(1 - z * z); th = i * 2.39996
        dirs.append(Vector((r * math.cos(th), r * math.sin(th), z)))
    me = obj.data; mw = obj.matrix_world
    ca = me.color_attributes.get("Col") or me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    me.color_attributes.active_color = ca
    try: me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
    except Exception: pass
    nrm = [v.normal for v in me.vertices]
    if hasattr(me, "corner_normals") and me.has_custom_normals:
        acc = [Vector() for _ in me.vertices]
        for l, cn in zip(me.loops, me.corner_normals): acc[l.vertex_index] += cn.vector
        nrm = [a.normalized() if a.length > 0 else n for a, n in zip(acc, nrm)]
    zs = [ (mw @ v.co).z for v in me.vertices ]; z0, z1 = height_range or (min(zs), max(zs))
    vals = []
    for v, n in zip(me.vertices, nrm):
        p = mw @ v.co; n = (mw.to_3x3() @ n).normalized(); occ = 0; cnt = 0
        for d in dirs:
            if d.dot(n) < 0: d = -d
            hit = bvh.ray_cast(p + n * .03, d, dist)
            cnt += 1
            if hit[0] is not None: occ += 1 - (hit[3] / dist) * .5
        ao = 1 - occ / max(cnt, 1)
        h = (p.z - z0) / max(z1 - z0, .01)
        val = base + (1 - base) * ao
        val *= (1 - top_light) + top_light * (n.z * .5 + .5) * 2 * .5 + top_light * .5
        val *= .82 + .18 * h
        if extra: val *= extra(p, n)
        vals.append(min(val, 1.15))
    for i, val in enumerate(vals):
        ca.data[i].color = (val, val, val, 1)
    return vals

# ---------------------------------------------------------------- malzemeler
def mat_tex(name, tex_path, factor=(1, 1, 1), alpha_clip=False, rough=.9, double=False, repeat=True):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
    im = bpy.data.images.load(tex_path);
    if tex_path.endswith(".png"): im.alpha_mode = "STRAIGHT"
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; t.extension = "REPEAT" if repeat else "EXTEND"
    va = nt.nodes.new("ShaderNodeVertexColor"); va.layer_name = "Col"
    m1 = nt.nodes.new("ShaderNodeMix"); m1.data_type = "RGBA"; m1.blend_type = "MULTIPLY"; m1.inputs[0].default_value = 1
    nt.links.new(t.outputs["Color"], m1.inputs[6]); nt.links.new(va.outputs["Color"], m1.inputs[7])
    out = m1.outputs[2]
    if factor != (1, 1, 1):
        m2 = nt.nodes.new("ShaderNodeMix"); m2.data_type = "RGBA"; m2.blend_type = "MULTIPLY"; m2.inputs[0].default_value = 1
        m2.inputs[7].default_value = (*factor, 1); nt.links.new(out, m2.inputs[6]); out = m2.outputs[2]
    nt.links.new(out, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if alpha_clip:
        r = nt.nodes.new("ShaderNodeMath"); r.operation = "ROUND"
        nt.links.new(t.outputs["Alpha"], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs["Alpha"])
    m.use_backface_culling = not double
    return m

def set_custom_normals(obj, fn):
    """fn(vertex_index, vertex_co, current_normal) → yeni normal ya da None (değiştirme)."""
    me = obj.data; out = []
    cn = [c.vector.copy() for c in me.corner_normals]
    for l in me.loops:
        v = me.vertices[l.vertex_index]; n = fn(l.vertex_index, v.co, cn[l.index])
        out.append(n if n is not None else cn[l.index])
    me.normals_split_custom_set(out)

# ---------------------------------------------------------------- dışa aktarım / doğrulama
def export(path, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
        export_image_format="AUTO", export_materials="EXPORT", export_normals=True, export_texcoords=True,
        export_tangents=False, export_vertex_color="MATERIAL")
    print("GLB", path, round(os.path.getsize(path) / 1024), "KB")

def verify(path):
    import json, struct
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    tris = 0; mn = Vector((1e9,) * 3); mx = -mn; info = []
    for o in bpy.context.scene.objects:
        if o.type != "MESH": continue
        t = sum(len(p.vertices) - 2 for p in o.data.polygons); tris += t
        for c in o.bound_box:
            v = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, v)); mx = Vector(map(max, mx, v))
        info.append((o.name, t, [m.name for m in o.data.materials]))
    with open(path, "rb") as f:
        f.read(12); ln, _ = struct.unpack("<II", f.read(8)); js = json.loads(f.read(ln))
    mats = [(m["name"], m.get("alphaMode", "OPAQUE"), m.get("doubleSided", False), m["pbrMetallicRoughness"].get("baseColorFactor")) for m in js["materials"]]
    attrs = [list(p["attributes"].keys()) for m in js["meshes"] for p in m["primitives"]]
    imgs = [(i.get("mimeType"), js["bufferViews"][i["bufferView"]]["byteLength"] // 1024) for i in js.get("images", [])]
    print("VERIFY", os.path.basename(path), "KB", os.path.getsize(path) // 1024, "tris", tris, "size", tuple(round(x, 2) for x in (mx - mn)), "min", tuple(round(x, 2) for x in mn))
    print("  objs", info); print("  mats", mats); print("  attrs", attrs); print("  imgs", imgs)
