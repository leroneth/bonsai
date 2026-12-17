"""BULANIKLIK: uygulamaya giren dosyalar bu çıktının σ=24 px Gauss bulanık, 402 px genişlikte halidir.
Bonsai uygulaması arka planı: huzurlu bir Japon bahçesi, mevsime ve gündüz/geceye göre.
Katmanlar uzaktan yakına çizilir; uzak katmanlar sise karışır ve bulanır (hava perspektifi).
Kullanım: python3 scene.py <mevsim> <day|night> <çıktı.webp>
"""
import sys, math, random
import numpy as np, cairocffi as cairo, cv2
from PIL import Image

W, H = 1000, 2170          # mantıksal tuval (telefon oranı)
S = 1.25                   # çizim ölçeği
PW, PH = int(W * S), int(H * S)
OUT_W = 804

season = sys.argv[1] if len(sys.argv) > 1 else "autumn"
night = (sys.argv[2] if len(sys.argv) > 2 else "day") == "night"
out = sys.argv[3] if len(sys.argv) > 3 else f"/tmp/scene_{season}.webp"
rnd = random.Random(11); np.random.seed(11)

def hexc(h):
    h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def mix(a, b, t): return tuple(a[i] * (1 - t) + b[i] * t for i in range(3))
def jitter(c, j=.06, lj=.0):
    k = 1 + rnd.uniform(-lj, lj); return tuple(min(1, max(0, c[i] * k + rnd.uniform(-j, j))) for i in range(3))

# ---------- mevsim paletleri ----------
P = {
  "spring": dict(sky=("#9ec3e6", "#f4e1e2"), sun="#fff0dc", mtn="#7f93b3", hills=["#8fb28a", "#a7c48f", "#e9b7c6"],
                 canopy=["#f4c3d2", "#efb0c4", "#f8d9e2", "#e7a2b9", "#fbe7ee"], canopy2=["#8fbf6c", "#a8cf7a", "#78a85c", "#c2dc8e"],
                 shrub=["#6f9e58", "#86b166", "#5d8a4b"], bloom=["#f08bb0", "#f7a8c4", "#ffffff", "#e96d9a"], moss=["#6f9b4c", "#83ad5a", "#5c8540"],
                 water=("#a9c6dc", "#6f96ad"), float_=["#f8c9d6", "#ffffff"], gravel="#e6ddcc"),
  "summer": dict(sky=("#76b0e0", "#e8f0e6"), sun="#fffbe6", mtn="#6f88a8", hills=["#5f8f55", "#76a35f", "#4d7a47"],
                 canopy=["#4f8a3f", "#64a04b", "#3f7536", "#7db65a", "#91c46a"], canopy2=["#3f7a3a", "#5a9446", "#2f6230"],
                 shrub=["#4f8a45", "#61a050", "#3e7539"], bloom=["#7d9fe0", "#a7b8ef", "#c9a5e6", "#ffffff"], moss=["#4f8a3c", "#65a048", "#3e7231"],
                 water=("#8fbad0", "#4f8199"), float_=["#4f8a3f", "#f2b8cc"], gravel="#e9e1cf"),
  "autumn": dict(sky=("#93b2d6", "#f7dcb6"), sun="#fff1d2", mtn="#8a8fa8", hills=["#c98a45", "#b5683a", "#8c9a55"],
                 canopy=["#d9442b", "#e8622f", "#c7331f", "#f08a3a", "#b52a22", "#f2a640"], canopy2=["#e8b23a", "#f2c84b", "#d99a2b", "#6f8a45"],
                 shrub=["#7c8f4a", "#9c6a35", "#c5532c"], bloom=["#e0502e", "#f2a640", "#c7331f"], moss=["#7c9448", "#90a752", "#66803c"],
                 water=("#a8bfd2", "#5f7f96"), float_=["#e0502e", "#f2a640", "#c7331f"], gravel="#e7dcc8"),
  "winter": dict(sky=("#a9bcd6", "#f4dfd4"), sun="#fff0e6", mtn="#8d9bb6", hills=["#8a9a8e", "#6f8a7a", "#b8c4c6"],
                 canopy=["#3f6b4f", "#4f7d5a", "#35604a", "#5b8a63"], canopy2=["#d8435a", "#e86a7c", "#f2a3b0", "#c22f47"],
                 shrub=["#3f6b4f", "#4f7d5a", "#2f5a44"], bloom=["#d32f45", "#e8506a", "#ffffff"], moss=["#5f7f55", "#6f8f60", "#4f6e48"],
                 water=("#b6c8d8", "#7290a8"), float_=["#ffffff", "#e8eef4"], gravel="#ebe5da"),
}[season]
SNOW = season == "winter"
SKY_TOP, SKY_HOR = hexc(P["sky"][0]), hexc(P["sky"][1])
if night:
    SKY_TOP, SKY_HOR = hexc("#0c1630"), hexc("#34405e")
NIGHT_TINT = hexc("#3a4a78")

def C(c, depth=0.0):
    """Renk: uzaklık arttıkça ufuk rengine karışır; gece maviye çekilip kararır."""
    c = hexc(c) if isinstance(c, str) else c
    c = mix(c, SKY_HOR if not night else hexc("#5a6688"), depth * .72)
    if night:
        lum = c[0] * .3 + c[1] * .59 + c[2] * .11
        c = mix(c, (lum, lum, lum), .45)
        c = tuple(c[i] * .42 * (1 - .25 * depth) + NIGHT_TINT[i] * .16 for i in range(3))
    return c

def surface():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, PW, PH); cx = cairo.Context(s); cx.scale(S, S); return s, cx
def to_np(s):
    a = np.frombuffer(s.get_data(), np.uint8).reshape(PH, PW, 4).astype(np.float32) / 255  # BGRA, önceden çarpılmış
    return a
def blur(a, r):
    if r <= 0: return a
    k = int(r * S * 3) | 1
    return cv2.GaussianBlur(a, (k, k), r * S)
canvas = np.zeros((PH, PW, 3), np.float32)
_TEX = {}
def tex(a, amt=.14, scale=6, seed=1):
    k = (scale, seed)
    if k not in _TEX: _TEX[k] = noise2d(PH, PW, scale * S, 4, seed)
    a = a.copy(); a[..., :3] *= (1 - amt / 2 + _TEX[k][..., None] * amt); return a
def comp(layer, op=1.0):
    global canvas
    al = layer[..., 3:4] * op
    canvas = canvas * (1 - al) + layer[..., :3][..., ::-1] * op

def fbm(n, oct=5, seed=0):
    r = np.random.RandomState(seed); out = np.zeros(n); amp = 1; tot = 0
    for o in range(oct):
        k = 2 ** o * 3 + 1; pts = r.rand(k); out += amp * np.interp(np.linspace(0, k - 1, n), np.arange(k), pts); tot += amp; amp *= .5
    return out / tot
def noise2d(h, w, scale, oct=4, seed=0):
    r = np.random.RandomState(seed); out = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(oct):
        gh, gw = max(2, int(h / scale * 2 ** o)), max(2, int(w / scale * 2 ** o))
        g = r.rand(gh, gw).astype(np.float32); out += amp * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); tot += amp; amp *= .5
    return out / tot

def rock(x, y, rx, ry, seed, depth=0.0, moss=.5):
    """Gerçekçi taş: düzensiz kontur, gürültülü yükseklik haritası, ışık-gölge, üstte yosun."""
    global canvas
    x0, y0 = int((x - rx * 1.4) * S), int((y - ry * 2.4) * S); x1, y1 = int((x + rx * 1.4) * S), int((y + ry * .9) * S)
    x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(PW, x1), min(PH, y1)
    hh, ww = y1 - y0, x1 - x0
    if hh <= 2 or ww <= 2: return
    yy_, xx_ = np.mgrid[y0:y1, x0:x1].astype(np.float32) / S
    u, v = (xx_ - x) / rx, (yy_ - (y - ry * .2)) / (ry * 2.1)
    ang = np.arctan2(v, u); r = np.random.RandomState(seed)
    ph = r.rand(4) * 6.28
    edge = 1 + .12 * np.sin(ang * 3 + ph[0]) + .07 * np.sin(ang * 5 + ph[1]) + .05 * np.sin(ang * 9 + ph[2])
    dist = np.sqrt(u ** 2 + v ** 2) / edge
    inside = (dist < 1) & (v < .45)
    n1 = noise2d(hh, ww, 26 * S, 4, seed); n2 = noise2d(hh, ww, 6 * S, 3, seed + 1)
    hgt = np.sqrt(np.clip(1 - dist ** 2, 0, 1)) * (1 + (n1 - .5) * .7) + (n2 - .5) * .12
    gy, gx = np.gradient(hgt * 60)
    nrm = np.stack([-gx, -gy, np.ones_like(gx) * 2.2], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    L = np.array([-.55, -.65, .55]); L /= np.linalg.norm(L)
    lam = np.clip((nrm * L).sum(-1), 0, 1)
    base = np.array(C(r.choice(["#8e887c", "#7f7a70", "#9a9285"]), depth))
    col = base[None, None, :] * (.38 + lam[..., None] * .85) * (.9 + n2[..., None] * .2)
    mossm = np.clip((nrm[..., 2] - .82) * 6 + (n1 - .5) * 3, 0, 1) * moss
    mc = np.array(C(P["moss"][0], depth)) * (.6 + lam[..., None] * .7)
    col = col * (1 - mossm[..., None]) + mc * mossm[..., None]
    if SNOW:
        sm = np.clip((nrm[..., 2] - .84) * 7 + (n1 - .5) * 2, 0, 1) * (v < -.12)
        col = col * (1 - sm[..., None]) + np.array(C("#f6f8fb", depth))[None, None, :] * (.85 + lam[..., None] * .15) * sm[..., None]
    # zemin gölgesi
    sd = np.sqrt(((xx_ - x - rx * .15) / (rx * 1.25)) ** 2 + ((yy_ - y - ry * .25) / (ry * .7)) ** 2)
    sh = np.clip(1 - sd, 0, 1) ** .7 * .45
    reg = canvas[y0:y1, x0:x1]; reg = reg * (1 - sh[..., None])
    a = cv2.GaussianBlur(inside.astype(np.float32), (3, 3), 0)[..., None]
    canvas[y0:y1, x0:x1] = reg * (1 - a) + np.clip(col, 0, 1) * a


# ---------- 1. gökyüzü ----------
yy = np.linspace(0, 1, PH)[:, None]
HOR = .40
t = np.clip(yy / HOR, 0, 1) ** 1.3
sky = np.array(SKY_TOP)[None, None, :] * (1 - t[..., None]) + np.array(SKY_HOR)[None, None, :] * t[..., None]
sky = np.broadcast_to(sky, (PH, PW, 3)).copy()
X, Y = np.meshgrid(np.arange(PW), np.arange(PH))
if not night:  # ufukta güneş ışıltısı
    d = np.sqrt(((X - PW * .78) / PW) ** 2 + ((Y - PH * .3) / PW) ** 2)
    sky += np.array(hexc(P["sun"]))[None, None, :] * np.exp(-d * 4.5)[..., None] * .55
    # bulutlar
    cl = noise2d(PH, PW, PW * .5, 5, 3)
    band = np.exp(-((yy - .14) / .07) ** 2) * .9 + np.exp(-((yy - .27) / .05) ** 2) * .6
    cm = np.clip((cl - .5) * 3.2, 0, 1) * band
    sky = sky * (1 - cm[..., None] * .55) + np.array([1, .98, .96])[None, None, :] * cm[..., None] * .55
else:          # ay ve yıldızlar
    d = np.sqrt((X - PW * .84) ** 2 + (Y - PH * .165) ** 2) / PW
    sky += np.array([.85, .88, 1])[None, None, :] * (np.exp(-d * 18) * .35)[..., None]
    sky[d < .042] = np.array([.97, .95, .88])
    r = np.random.RandomState(5)
    for _ in range(260):
        x, y = r.randint(0, PW), r.randint(0, int(PH * .3)); b = r.rand() ** 2 * .9
        cv2.circle(sky, (x, y), 1 if r.rand() < .9 else 2, (b, b, b * .95), -1, cv2.LINE_AA)
    cl = noise2d(PH, PW, PW * .5, 5, 3); band = np.exp(-((yy - .2) / .06) ** 2) * .7
    cm = np.clip((cl - .55) * 3, 0, 1) * band; sky = sky * (1 - cm[..., None] * .4) + np.array([.3, .34, .48])[None, None, :] * cm[..., None] * .4
canvas = np.clip(sky, 0, 1).astype(np.float32)

# ---------- 2. uzak dağlar ve sis ----------
def ridge(y0, amp, depth, color, seed, blurr, sharp=1.0):
    s, cx = surface(); n = 400; xs = np.linspace(-20, W + 20, n)
    h = fbm(n, 6, seed); h = (h - h.min()) / (h.max() - h.min())
    h = h ** sharp
    cx.move_to(-20, H);
    for x, v in zip(xs, h): cx.line_to(x, y0 - v * amp)
    cx.line_to(W + 20, H); cx.close_path()
    g = cairo.LinearGradient(0, y0 - amp, 0, y0 + 160)
    c1 = C(color, depth); c2 = C(color, min(1, depth + .25))
    g.add_color_stop_rgb(0, *c1); g.add_color_stop_rgb(1, *c2); cx.set_source(g); cx.fill()
    comp(blur(tex(to_np(s), .16, 14, seed), blurr))
def mist(y, hgt, a):
    m = np.exp(-((yy - y / H) / (hgt / H)) ** 2) * a
    col = np.array(C(SKY_HOR if not night else hexc("#4a5676"), .0)) if night else np.array(SKY_HOR)
    global canvas; canvas = canvas * (1 - m[..., None]) + col[None, None, :] * m[..., None]
ridge(700, 170, .78, P["mtn"], 1, 2.5, 1.0)
mist(690, 60, .55)
ridge(770, 120, .6, P["mtn"], 2, 1.8, 1.0)
mist(770, 50, .5)
ridge(845, 120, .42, P["hills"][2] if season != "autumn" else "#9a7a5a", 3, 1.2)
mist(850, 40, .35)

# ---------- 3. uzak ağaç sırası ve pagoda ----------
def foliage(cx, x, y, rx, ry, cols, depth, density=1.0, leaf=3.4):
    """Düzensiz yaprak bulutu: alt kümelerden oluşur, kenarları dağınık, altı gölgeli, üstü ışıklı."""
    subs = []
    for _ in range(rnd.randint(7, 12)):
        a = rnd.random() * 2 * math.pi; r = math.sqrt(rnd.random()) * .62
        subs.append((x + math.cos(a) * rx * r, y + math.sin(a) * ry * r * .9, rx * rnd.uniform(.3, .5), ry * rnd.uniform(.38, .6)))
    subs.sort(key=lambda q: q[1])
    dark = mix(hexc(cols[0]), (0, 0, 0), .45)
    for sx, sy, srx, sry in subs:   # gölge tabanı
        cx.save(); cx.translate(sx + srx * .08, sy + sry * .18); cx.scale(srx * .92, sry * .85); cx.arc(0, 0, 1, 0, 2 * math.pi); cx.restore()
        cx.set_source_rgba(*C(dark, depth), .9); cx.fill()
    for sx, sy, srx, sry in subs:
        n = int(srx * sry * .9 * density)
        for _ in range(n):
            gx, gy = rnd.gauss(0, .45), rnd.gauss(0, .45)
            if gx * gx + gy * gy > 1.15: continue
            px, py = sx + gx * srx, sy + gy * sry
            lit = -gx * .45 - gy * .8 - (py - y) / ry * .25          # üst-sol ışık
            base = hexc(rnd.choice(cols))
            base = mix(base, (1, .98, .9), max(0, lit) * .32) if lit > 0 else mix(base, (0, 0, 0), min(.55, -lit * .4))
            cx.set_source_rgba(*C(jitter(base, .03), depth), .95)
            s_ = leaf * rnd.uniform(.6, 1.25)
            cx.save(); cx.translate(px, py); cx.rotate(rnd.random() * math.pi); cx.scale(s_, s_ * .6); cx.arc(0, 0, 1, 0, 2 * math.pi); cx.restore(); cx.fill()
def blob_canopy(cx, x, y, rx, ry, cols, depth, n, leaf=3.2, light=(-.6, -.8)):
    for _ in range(n):
        a = rnd.random() * 2 * math.pi; r = math.sqrt(rnd.random())
        px, py = x + math.cos(a) * rx * r, y + math.sin(a) * ry * r
        # üst-sol ışık: kenara göre açık/koyu
        sh = (math.cos(a) * light[0] + math.sin(a) * light[1]) * r
        base = hexc(rnd.choice(cols)); base = mix(base, (1, 1, .95), max(0, sh) * .28); base = mix(base, (0, 0, 0), max(0, -sh) * .28)
        cx.set_source_rgba(*C(jitter(base, .035), depth), .9)
        s_ = leaf * rnd.uniform(.6, 1.3)
        cx.save(); cx.translate(px, py); cx.rotate(rnd.random() * math.pi); cx.scale(s_, s_ * .62); cx.arc(0, 0, 1, 0, 2 * math.pi); cx.restore(); cx.fill()
def treeline(y0, depth, seed, blurr):
    s, cx = surface(); r = random.Random(seed); x = -30
    while x < W + 30:
        w = r.uniform(40, 90); h = r.uniform(50, 110)
        if r.random() < .3:  # sivri iğne yapraklı
            cols = ["#3f5f48", "#4a6b50", "#36533f"]
            for k in range(5):
                yk = y0 - h * k / 5; wk = w * .5 * (1 - k / 6)
                cx.move_to(x - wk, yk); cx.line_to(x, yk - h * .45); cx.line_to(x + wk, yk); cx.close_path(); cx.set_source_rgb(*C(r.choice(cols), depth)); cx.fill()
        else:
            cols = P["canopy"] if r.random() < .5 else P["canopy2"]
            foliage(cx, x, y0 - h * .5, w * .6, h * .55, cols, depth, 1.4, 3.6)
        x += w * r.uniform(.45, .7)
    cx.rectangle(-10, y0 - 10, W + 20, 60); cx.set_source_rgb(*C(P["hills"][0], depth + .05)); cx.fill()
    comp(blur(to_np(s), blurr))
def pagoda(x, y, sc, depth):
    s, cx = surface(); col = C("#3b3431", depth); roof = C("#2e2a2c", depth)
    for i in range(3):
        w = (90 - i * 18) * sc; yb = y - i * 46 * sc
        cx.rectangle(x - w * .28, yb - 30 * sc, w * .56, 30 * sc); cx.set_source_rgb(*C("#b3442e" if i == 0 else "#a63e2b", depth)); cx.fill()
        cx.move_to(x - w * .62, yb - 26 * sc); cx.curve_to(x - w * .4, yb - 34 * sc, x - w * .2, yb - 44 * sc, x, yb - 48 * sc)
        cx.curve_to(x + w * .2, yb - 44 * sc, x + w * .4, yb - 34 * sc, x + w * .62, yb - 26 * sc); cx.line_to(x + w * .5, yb - 22 * sc); cx.line_to(x - w * .5, yb - 22 * sc); cx.close_path()
        cx.set_source_rgb(*roof); cx.fill()
    cx.move_to(x, y - 140 * sc); cx.line_to(x, y - 185 * sc); cx.set_line_width(3 * sc); cx.set_source_rgb(*col); cx.stroke()
    comp(blur(to_np(s), .9))
pagoda(770, 905, 1.0, .35)
treeline(935, .32, 4, .9)
mist(925, 30, .18)

# ---------- 4. gölet ----------
WATER_Y0, WATER_Y1 = 960, 1370
reflect_src = canvas[int(PH * 0.25):int(WATER_Y0 * S), :, :].copy()
def pond():
    global canvas
    y0, y1 = int(WATER_Y0 * S), int(WATER_Y1 * S)
    h = y1 - y0
    ref = reflect_src[::-1][:h]
    if ref.shape[0] < h: ref = np.concatenate([ref, np.repeat(ref[-1:], h - ref.shape[0], 0)], 0)
    # dalgalı yansıma: satırları hafif kaydır
    ref = ref.copy(); rr = np.random.RandomState(2)
    for i in range(0, h, 2):
        sh = int(math.sin(i * .09) * 3 + rr.randn() * 1.2); ref[i:i + 2] = np.roll(ref[i:i + 2], sh, axis=1)
    ref = cv2.GaussianBlur(ref, (0, 0), sigmaX=1.2, sigmaY=5)
    wt, wb = np.array(C(P["water"][0])), np.array(C(P["water"][1]))
    tt = np.linspace(0, 1, h)[:, None, None]
    base = wt * (1 - tt) + wb * tt
    water = ref * .55 + base * .45
    # parlak dalga çizgileri
    rr = np.random.RandomState(8)
    for _ in range(420):
        yv = rr.randint(0, h); xv = rr.randint(0, PW); L = rr.randint(10, 60); a = rr.rand() * .35
        cv2.line(water, (xv, yv), (xv + L, yv), tuple((np.array([1, 1, 1]) * (1 if not night else .55)).tolist()), 1, cv2.LINE_AA) if a > .25 else None
    # kıyı kenarı yumuşak
    edge = np.clip(np.linspace(0, 1, h) * 12, 0, 1)[:, None, None]
    canvas[y0:y1] = canvas[y0:y1] * (1 - edge) + water * edge
pond()
def ground(y_top_pts, color_list, depth, seed, ybot=H):
    s, cx = surface(); r = random.Random(seed)
    cx.move_to(-20, ybot)
    for x, y in y_top_pts: cx.line_to(x, y)
    cx.line_to(W + 20, ybot); cx.close_path()
    g = cairo.LinearGradient(0, min(p[1] for p in y_top_pts), 0, H)
    g.add_color_stop_rgb(0, *C(color_list[1], depth)); g.add_color_stop_rgb(1, *C(color_list[2], depth)); cx.set_source(g); cx.fill_preserve()
    cx.clip()
    # yosun dokusu
    for _ in range(9000):
        x = r.uniform(0, W); y = r.uniform(min(p[1] for p in y_top_pts), H)
        cx.set_source_rgba(*C(jitter(hexc(r.choice(color_list)), .05), depth), .55)
        if y > ybot: continue
        cx.arc(x, y, r.uniform(1.2, 3.2), 0, 2 * math.pi); cx.fill()
    lay = tex(tex(to_np(s), .3, 40, seed), .2, 4, seed + 1)
    if SNOW:  # karla örtülü yosun: yer yer yeşil görünür
        n = noise2d(PH, PW, 12 * S, 5, seed + 7); m = np.clip((n - .3) * 3.2, 0, 1) * lay[..., 3]
        snow = np.array(C("#f4f7fb", depth))[::-1]
        lay[..., :3] = lay[..., :3] * (1 - m[..., None]) + snow[None, None, :] * m[..., None] * (.88 + n[..., None] * .12)
    comp(lay)
def shrub(cx, x, y, rx, ry, depth, flowers=True):
    # gölge
    cx.save(); cx.translate(x, y + ry * .85); cx.scale(rx * 1.05, ry * .28); cx.arc(0, 0, 1, 0, 2 * math.pi); cx.restore()
    cx.set_source_rgba(*C("#1d2a18", depth), .35); cx.fill()
    cx.save(); cx.translate(x, y); cx.scale(rx, ry); cx.arc(0, 0, 1, 0, 2 * math.pi); cx.restore()
    cx.set_source_rgba(*C(P["shrub"][2], depth), 0); cx.fill()
    foliage(cx, x, y, rx * 1.05, ry * 1.0, P["shrub"], depth, 1.6, 3.0)
    if flowers and season != "winter":
        cols = P["bloom"] if season != "autumn" else ["#d9442b", "#e8622f", "#f2a640"]
        for _ in range(int(rx * ry * (.18 if season in ("spring", "summer") else .3))):
            a = rnd.random() * 2 * math.pi; rr = math.sqrt(rnd.random()) * .92
            px, py = x + math.cos(a) * rx * rr, y + math.sin(a) * ry * rr
            if py > y + ry * .5: continue
            cx.set_source_rgb(*C(jitter(hexc(rnd.choice(cols)), .04), depth)); cx.arc(px, py, rnd.uniform(1.8, 3.6), 0, 2 * math.pi); cx.fill()
    if SNOW:
        cx.save(); cx.translate(x, y - ry * .35); cx.scale(rx * .92, ry * .62); cx.arc(0, 0, 1, math.pi * 1.05, math.pi * 1.95); cx.restore()
        cx.close_path(); cx.set_source_rgb(*C("#f8fbff", depth)); cx.fill()
# uzak kıyı
far_bank = [(x, 968 + math.sin(x / 90) * 6) for x in range(-20, W + 30, 20)]
ground(far_bank, P["moss"], .25, 5, 1000)
s, cx = surface()
for x, y, rx, ry in [(640, 975, 60, 30), (720, 985, 44, 24), (880, 970, 70, 34), (560, 990, 36, 20)]: shrub(cx, x, y, rx, ry, .25)
comp(blur(to_np(s), .5))

for k, x in enumerate(range(10, 1000, 38)):
    rock(x + rnd.uniform(-8, 8), 992 + math.sin(x / 90) * 6, rnd.uniform(9, 16), rnd.uniform(4, 7), 200 + k, .24, .5)
# koi ve yüzen şeyler
def koi_and_float():
    s, cx = surface(); r = random.Random(3)
    if season != "winter":
        for i in range(7):
            x, y = r.uniform(120, 880), r.uniform(1010, 1260); a = r.uniform(-.4, .4) + (math.pi if r.random() < .5 else 0)
            cx.save(); cx.translate(x, y); cx.rotate(a); cx.scale(1, .42)
            col = r.choice(["#f06a2a", "#f3f0ea", "#e8492a", "#f3b23a"])
            cx.arc(0, 0, 13, 0, 2 * math.pi); cx.set_source_rgba(*C(col, .1), .85); cx.fill()
            cx.move_to(-12, 0); cx.line_to(-26, -7); cx.line_to(-26, 7); cx.close_path(); cx.fill()
            if r.random() < .6: cx.arc(4, -3, 5, 0, 2 * math.pi); cx.set_source_rgba(*C("#ffffff" if col != "#f3f0ea" else "#e8492a", .1), .8); cx.fill()
            cx.restore()
    for _ in range(90 if season in ("spring", "autumn") else 26):
        x, y = r.uniform(30, 970), r.uniform(1000, 1280); sc = 1 - (y - 1000) / 900
        cx.save(); cx.translate(x, y); cx.rotate(r.random() * 6); cx.scale(1, .45)
        if season == "summer":
            cx.arc(0, 0, 16, .3, 2 * math.pi); cx.line_to(0, 0); cx.set_source_rgb(*C(jitter(hexc("#4f8a3f"), .05), .05)); cx.fill()
            if r.random() < .25: cx.arc(0, -5, 6, 0, 2 * math.pi); cx.set_source_rgb(*C("#f6c3d4", .05)); cx.fill()
        elif season == "winter":
            cx.arc(0, 0, r.uniform(8, 20), 0, 2 * math.pi); cx.set_source_rgba(*C("#ffffff", .05), .25); cx.fill()
        else:
            cx.arc(0, 0, r.uniform(2.5, 5), 0, 2 * math.pi); cx.set_source_rgba(*C(r.choice(P["float_"]), .05), .9); cx.fill()
        cx.restore()
    comp(blur(to_np(s), .4))
koi_and_float()

# ---------- 5. kırmızı kemer köprü ----------
def bridge():
    s, cx = surface()
    x0, x1, yb, hgt = 70, 520, 1075, 95
    red, dark = C("#c23b26", .12), C("#7d2418", .12)
    def arc_y(x): u = (x - x0) / (x1 - x0); return yb - math.sin(u * math.pi) * hgt
    # gövde
    cx.move_to(x0, yb + 14)
    for i in range(61): x = x0 + (x1 - x0) * i / 60; cx.line_to(x, arc_y(x) + 14)
    for i in range(61): x = x1 - (x1 - x0) * i / 60; cx.line_to(x, arc_y(x) + 34)
    cx.close_path(); cx.set_source_rgb(*dark); cx.fill()
    # alt kemer
    cx.move_to(x0 + 30, yb + 40)
    for i in range(41): x = x0 + 30 + (x1 - x0 - 60) * i / 40; cx.line_to(x, arc_y(x) + 34 + 4)
    cx.set_line_width(10); cx.set_source_rgb(*red); cx.stroke()
    # korkuluk
    for off, lw in ((-30, 6), (-14, 4)):
        cx.move_to(x0, arc_y(x0) + off)
        for i in range(61): x = x0 + (x1 - x0) * i / 60; cx.line_to(x, arc_y(x) + off)
        cx.set_line_width(lw); cx.set_source_rgb(*red); cx.stroke()
    for i in range(11):
        x = x0 + 8 + (x1 - x0 - 16) * i / 10; y = arc_y(x)
        cx.rectangle(x - 4, y - 36, 8, 50); cx.set_source_rgb(*red); cx.fill()
        cx.rectangle(x - 5, y - 40, 10, 6); cx.set_source_rgb(*C("#d8b24a", .12)); cx.fill()
    a = to_np(s); comp(blur(a, .5))
    # yansıma
    y0 = int((yb + 20) * S); band = a[:y0][::-1][: int(200 * S)].copy()
    band = cv2.GaussianBlur(band, (0, 0), sigmaX=1.5, sigmaY=4)
    h = band.shape[0]; fade = np.linspace(.55, 0, h)[:, None, None]
    region = canvas[y0:y0 + h]; al = band[..., 3:4] * fade
    canvas[y0:y0 + h] = region * (1 - al) + band[..., :3][..., ::-1] * al
bridge()

# ---------- 6. kıyılar, yosun ve budanmış çalılar (o-karikomi) ----------
# ---------- 7. taş fener (kasuga dōrō) ----------
def lantern(x, yb, sc, depth):
    s, cx = surface(); st, stD = C("#9a958b", depth), C("#6e6a62", depth)
    def box(x0, y0, w, h, c): cx.rectangle(x0, y0, w, h); cx.set_source_rgb(*c); cx.fill()
    box(x - 34 * sc, yb - 18 * sc, 68 * sc, 18 * sc, stD)                    # taban
    box(x - 10 * sc, yb - 120 * sc, 20 * sc, 104 * sc, st)                   # gövde
    box(x - 30 * sc, yb - 138 * sc, 60 * sc, 20 * sc, stD)                   # tabla
    box(x - 24 * sc, yb - 190 * sc, 48 * sc, 52 * sc, st)                    # ışık odası
    win = C("#f7c86a", 0) if night else C("#4a4038", depth)
    box(x - 11 * sc, yb - 180 * sc, 22 * sc, 30 * sc, win)
    cx.move_to(x - 52 * sc, yb - 190 * sc); cx.curve_to(x - 30 * sc, yb - 200 * sc, x - 10 * sc, yb - 226 * sc, x, yb - 232 * sc)
    cx.curve_to(x + 10 * sc, yb - 226 * sc, x + 30 * sc, yb - 200 * sc, x + 52 * sc, yb - 190 * sc); cx.close_path(); cx.set_source_rgb(*stD); cx.fill()
    cx.arc(x, yb - 240 * sc, 9 * sc, 0, 2 * math.pi); cx.fill()
    # yosun lekeleri
    for _ in range(60):
        px, py = x + rnd.uniform(-30, 30) * sc, yb - rnd.uniform(0, 230) * sc
        cx.set_source_rgba(*C(rnd.choice(P["moss"]), depth), .6); cx.arc(px, py, rnd.uniform(1, 3) * sc, 0, 2 * math.pi); cx.fill()
    if SNOW:
        cx.move_to(x - 50 * sc, yb - 192 * sc); cx.curve_to(x - 28 * sc, yb - 204 * sc, x - 10 * sc, yb - 228 * sc, x, yb - 234 * sc)
        cx.curve_to(x + 10 * sc, yb - 228 * sc, x + 28 * sc, yb - 204 * sc, x + 50 * sc, yb - 192 * sc); cx.curve_to(x + 20 * sc, yb - 210 * sc, x - 20 * sc, yb - 210 * sc, x - 50 * sc, yb - 192 * sc)
        cx.set_source_rgb(*C("#f8fbff", depth)); cx.fill()
        box(x - 30 * sc, yb - 143 * sc, 60 * sc, 6 * sc, C("#f8fbff", depth))
    comp(to_np(s))
    return (x, yb - 165 * sc)

# yakın kıyı (sağ) ve sol kıyı
near_bank = [(x, 1270 + 40 * math.sin(x / 160 + 1) - (x - 500) * .06) for x in range(-20, W + 30, 20)]
ground(near_bank, P["moss"], .06, 6)
glow_at = lantern(800, 1300, 1.05, .05)

# ---------- 8. ana ağaç (sol): mevsime göre akçaağaç / sakura / çam ve erik ----------
def main_tree():
    s, cx = surface()
    bark, barkD = C("#5b4a3e", .02), C("#3c3029", .02)
    def limb(x0, y0, x1, y1, w0, w1, bend):
        mx, my = (x0 + x1) / 2 + bend, (y0 + y1) / 2
        nx, ny = -(y1 - y0), (x1 - x0); L = math.hypot(nx, ny) or 1; nx, ny = nx / L, ny / L
        cx.move_to(x0 + nx * w0, y0 + ny * w0); cx.curve_to(mx + nx * (w0 + w1) / 2, my + ny * (w0 + w1) / 2, mx + nx * (w0 + w1) / 2, my + ny * (w0 + w1) / 2, x1 + nx * w1, y1 + ny * w1)
        cx.line_to(x1 - nx * w1, y1 - ny * w1); cx.curve_to(mx - nx * (w0 + w1) / 2, my - ny * (w0 + w1) / 2, mx - nx * (w0 + w1) / 2, my - ny * (w0 + w1) / 2, x0 - nx * w0, y0 - ny * w0)
        cx.close_path(); g = cairo.LinearGradient(x0 - 40, 0, x0 + 40, 0); g.add_color_stop_rgb(0, *barkD); g.add_color_stop_rgb(.6, *bark); g.add_color_stop_rgb(1, *barkD); cx.set_source(g); cx.fill()
    # gövde ve dallar
    limb(150, 1420, 190, 1150, 34, 22, -60); limb(190, 1150, 120, 900, 22, 14, 30); limb(190, 1150, 380, 980, 16, 8, -20)
    limb(120, 900, 60, 760, 14, 8, 10); limb(120, 900, 300, 800, 10, 5, -30); limb(380, 980, 520, 930, 8, 4, -10)
    clusters = [(60, 760, 110, 70), (180, 800, 120, 75), (310, 800, 110, 60), (420, 920, 95, 55), (530, 925, 70, 40), (90, 880, 90, 55), (250, 900, 90, 50)]
    if season == "winter":
        # çam yastıkları + erik çiçekleri
        for x, y, rx, ry in clusters:
            foliage(cx, x, y, rx, ry * .7, P["canopy"], .02, 1.1, 3.6)
            cx.save(); cx.translate(x, y - ry * .35); cx.scale(rx * .9, ry * .35); cx.arc(0, 0, 1, math.pi, 2 * math.pi); cx.restore(); cx.close_path(); cx.set_source_rgb(*C("#f8fbff", .02)); cx.fill()
    else:
        cols = P["canopy"] if season != "summer" else P["canopy"]
        for x, y, rx, ry in clusters:
            foliage(cx, x, y, rx, ry, cols, .02, 1.3, 3.8)
    comp(blur(to_np(s), .3))
main_tree()

# ---------- 9. önde tırmıklanmış çakıl ve yosunlu taşlar ----------
GRAVEL_Y = 1420
def gravel():
    global canvas
    y0 = int(GRAVEL_Y * S); h = PH - y0
    base = np.array(C(P["gravel"], 0))
    g = np.broadcast_to(base, (h, PW, 3)).copy()
    grain = noise2d(h, PW, 2.2, 2, 9)[..., None]
    g = g * (.93 + grain * .12)
    stones = [(330, 1620, 95, 34), (760, 1830, 120, 42), (160, 1990, 70, 26)]
    # tırmık çizgileri: taşların etrafında halka, uzakta perspektifte yatay
    yy_, xx_ = np.mgrid[0:h, 0:PW].astype(np.float32); yy_ = yy_ / S + GRAVEL_Y; xx_ = xx_ / S
    persp = (yy_ - GRAVEL_Y + 60) / 900                     # yakına doğru aralık büyür
    field = yy_ / (9 + persp * 12)
    best = np.full(field.shape, 99.0, np.float32)
    for (sx, sy, rx, ry) in stones:
        d = np.sqrt(((xx_ - sx) / (rx * 1.15)) ** 2 + ((yy_ - sy + ry * .2) / (ry * 1.3)) ** 2)
        ring = (d - 1) * ry * 1.3 / (5.5 + persp * 6)
        zone = (d < 2.35) & (d < best)
        field = np.where(zone, ring, field); best = np.where(zone, d, best)
    ph = field * 2 * math.pi
    shade = np.sin(ph)
    lo = np.clip(-shade, 0, 1) ** 1.5; hi = np.clip(shade, 0, 1) ** 4
    g = g * (1 - lo[..., None] * .2) + np.array([1, 1, 1]) * hi[..., None] * (.16 if not night else .04)
    if night: g = g * .72
    fade = np.clip(np.linspace(0, 1, h) * 14, 0, 1)[:, None, None]
    canvas[y0:] = canvas[y0:] * (1 - fade) + g * fade
    return stones
# kıyı taşları: göletin iki yakası
for k, x in enumerate(range(30, 1000, 46)):
    yb = 1270 + 40 * math.sin(x / 160 + 1) - (x - 500) * .06
    if 690 < x < 880 or 100 < x < 240: continue
    rock(x + rnd.uniform(-10, 10), yb + 8, rnd.uniform(16, 30), rnd.uniform(7, 12), 100 + k, .04, .6)
stones = gravel()
def stones_draw():
    for k, (x, y, rx, ry) in enumerate(stones): rock(x, y, rx, ry, 40 + k, 0, .7)
    s, cx = surface()
    for x, y, rx, ry in [(80, 1430, 120, 52), (930, 1440, 110, 50), (560, 1400, 60, 26)]: shrub(cx, x, y, rx, ry, 0)
    comp(blur(to_np(s), .25))
stones_draw()

# ---------- 10. üstten sarkan dal (sağ üst köşe) ----------
def hanging():
    s, cx = surface(); bark = C("#4a3c33", 0)
    cx.move_to(W + 20, 40); cx.curve_to(900, 70, 820, 60, 720, 130); cx.set_line_width(9); cx.set_source_rgb(*bark); cx.stroke()
    cx.move_to(860, 70); cx.curve_to(840, 130, 800, 170, 760, 210); cx.set_line_width(5); cx.stroke()
    cols = P["canopy"] if season != "winter" else P["canopy2"]
    for x, y, rx, ry in [(740, 140, 70, 40), (800, 200, 60, 38), (900, 100, 80, 45), (960, 60, 70, 40)]:
        if season == "winter":  # erik dalı: çıplak dal ve çiçekler
            for _ in range(int(rx * ry * .05)):
                px, py = x + rnd.uniform(-rx, rx) * .8, y + rnd.uniform(-ry, ry) * .7
                cx.set_source_rgb(*C(rnd.choice(cols), 0)); cx.arc(px, py, rnd.uniform(3, 5.5), 0, 2 * math.pi); cx.fill()
                cx.set_source_rgb(*C("#f9d77a", 0)); cx.arc(px, py, 1.2, 0, 2 * math.pi); cx.fill()
        else:
            foliage(cx, x, y, rx, ry, cols, 0, 1.1, 4.2)
    comp(blur(to_np(s), .6), .92)
hanging()

# ---------- 11. havada süzülen yapraklar / yapraklar / kar ----------
def drift():
    s, cx = surface(); r = random.Random(21)
    n = {"spring": 140, "autumn": 70, "winter": 260, "summer": 0}[season]
    for _ in range(n):
        x, y = r.uniform(0, W), r.uniform(0, H); sz = r.uniform(2, 5.5) * (1 + y / H)
        if season == "winter": cx.set_source_rgba(1, 1, 1, r.uniform(.5, .9) * (.8 if not night else .5)); cx.arc(x, y, sz * .6, 0, 2 * math.pi); cx.fill(); continue
        cx.save(); cx.translate(x, y); cx.rotate(r.random() * 6); cx.scale(sz, sz * .55); cx.arc(0, 0, 1, 0, 2 * math.pi); cx.restore()
        cx.set_source_rgba(*C(r.choice(P["canopy"]), 0), .85); cx.fill()
    if season == "summer":  # ateş böcekleri gece, kelebek yerine yumuşak ışık zerreleri gündüz
        for _ in range(40 if night else 0):
            x, y = r.uniform(0, W), r.uniform(900, 1500); cx.set_source_rgba(1, .95, .6, .9); cx.arc(x, y, 2.2, 0, 2 * math.pi); cx.fill()
    comp(blur(to_np(s), .35))
drift()

# ---------- 12. gece ışıkları ----------
if night:
    gx, gy = glow_at[0] * S, glow_at[1] * S
    d = np.sqrt((X - gx) ** 2 + (Y - gy) ** 2) / PW
    glow = np.exp(-d * 9)[..., None] * np.array([1, .72, .35])[None, None, :] * .55
    canvas = canvas + glow
    if season == "summer":
        pass

# ---------- son: hafif kâğıt dokusu, vinyet, kaydet ----------
gr = noise2d(PH, PW, 1.5, 2, 33)[..., None]
canvas = canvas * (.97 + gr * .05)
vx = (X / PW - .5); vy = (Y / PH - .55)
vig = 1 - np.clip((vx ** 2 * 1.2 + vy ** 2 * .9) - .12, 0, 1)[..., None] * .35
canvas = np.clip(canvas * vig, 0, 1)
img = (canvas * 255).astype(np.uint8)
img = cv2.resize(img, (OUT_W, int(PH * OUT_W / PW)), interpolation=cv2.INTER_AREA)
Image.fromarray(img).save(out, "WEBP", quality=82, method=6)
print("saved", out)
