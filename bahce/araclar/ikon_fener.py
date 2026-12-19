import cairocffi as cairo, math, sys
S = 1024; CX, CY = 512, 512           # ışıklı hazne tam ortada
E = math.radians(13); SE, CE = math.sin(E), math.cos(E)
BG = (0xeb/255, 0xe6/255, 0xda/255)
def hx(h): h = h.lstrip("#"); return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4))
# taş: soldan ışık, sol yüzler açık, sağ yüzler koyu, üst yüzler en açık
TOP, LFT, RGT, EDGE = hx("d9d4c8"), hx("c2bdb0"), hx("9f998c"), hx("857f72")
LIT, LIT2, LAT = hx("f7c873"), hx("efb259"), hx("7c5b3c")
def P(X, D, y):  # plan (X sağa, D derinlik: + arka) ve yükseklik (y yukarı, ekran pikseli)
    return (CX + X, CY - y * CE - D * SE)
def dia(r): return [(0, -r), (r, 0), (0, r), (-r, 0)]   # ön, sağ, arka, sol köşeler
surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(surf)
c.set_source_rgb(*BG); c.paint()
def poly(pts, col, a=1):
    c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.close_path(); c.set_source_rgba(*col, a); c.fill()
def prism(r, y0, y1, top=True, lc=LFT, rc=RGT, tc=TOP):
    f, rr, b, l = dia(r)
    poly([P(*l, y1), P(*f, y1), P(*f, y0), P(*l, y0)], lc)
    poly([P(*f, y1), P(*rr, y1), P(*rr, y0), P(*f, y0)], rc)
    if top: poly([P(*f, y1), P(*rr, y1), P(*b, y1), P(*l, y1)], tc)
# sıcak hale (çok hafif)
g = cairo.RadialGradient(CX, CY, 10, CX, CY, 300); g.add_color_stop_rgba(0, *hx("f6c56e"), .26); g.add_color_stop_rgba(1, *hx("f6c56e"), 0)
c.set_source(g); c.paint()
# boyun (gövde): alt kenardan girer, kaidesi görünmez; hafif genişleyerek iner
prism(78, -700, -150, top=False)
# orta tabla (chūdai): iki katlı ince levha
prism(160, -170, -138)
prism(190, -146, -112)
# ışık haznesi (hibukuro): köşesi tam ortada
RF, H0, H1 = 122, -112, 112
prism(RF, H0, H1, top=False)
def face(side, s, h):  # side: -1 sol yüz (sol köşe->ön köşe), +1 sağ yüz (ön->sağ)
    a, b = ((-RF, 0), (0, -RF)) if side < 0 else ((0, -RF), (RF, 0))
    X = a[0] + (b[0] - a[0]) * s; D = a[1] + (b[1] - a[1]) * s; return P(X, D, H0 + (H1 - H0) * h)
for side, col in ((-1, LIT), (1, LIT2)):
    s0, s1, h0, h1 = .16, .84, .14, .88
    poly([face(side, s0, h1), face(side, s1, h1), face(side, s1, h0), face(side, s0, h0)], col)
    c.set_source_rgb(*LAT); c.set_line_width(7); c.set_line_cap(cairo.LINE_CAP_BUTT)
    for k in (1, 2):  # dikey çıtalar
        s = s0 + (s1 - s0) * k / 3; c.move_to(*face(side, s, h0)); c.line_to(*face(side, s, h1)); c.stroke()
    for k in (1, 2, 3):  # yatay çıtalar
        h = h0 + (h1 - h0) * k / 4; c.move_to(*face(side, s0, h)); c.line_to(*face(side, s1, h)); c.stroke()
# çatı altı başlık
prism(140, 112, 140)
# çatı (kasa): geniş, köşeleri yukarı kalkık, iki görünen yüzü
R, YE, YA, UP, TH = 332, 168, 262, 52, 26
apex = P(0, 0, YA)
def eave(a, b, n=40, dy=0):
    pts = []
    for i in range(n + 1):
        t = i / n; X = a[0] + (b[0] - a[0]) * t; D = a[1] + (b[1] - a[1]) * t
        lift = UP * ((abs(t - .5) * 2) ** 2.2)          # köşelerde yukarı kıvrılır
        pts.append(P(X, D, YE + lift + dy))
    return pts
f, rr, b, l = dia(R)
# saçak kalınlığı (önce, yüzeylerin altında)
for a_, b_, col in ((l, f, EDGE), (f, rr, hx("6f6a5f"))):
    top_ = eave(a_, b_); bot = eave(a_, b_, dy=-TH); poly(top_ + bot[::-1], col)
poly([apex] + eave(l, f), hx("cfc9bc"))     # sol ön yüz
poly([apex] + eave(f, rr), hx("aaa497"))    # sağ ön yüz
# tepe: küçük kaide + hōju (soğan biçimli topuz)
prism(38, YA - 6, YA + 14)
by, rw, hh = YA + 14, 42, 76   # topuz tabanı, yarı genişlik, yükseklik
def hoju(x0, x1, col):
    c.save(); c.rectangle(x0, 0, x1 - x0, S); c.clip()
    bx, byy = P(0, 0, by); top = (bx, byy - hh)
    c.move_to(bx - rw * .55, byy); c.curve_to(bx - rw * 1.15, byy - hh * .35, bx - rw * .9, byy - hh * .78, top[0], top[1])
    c.curve_to(bx + rw * .9, byy - hh * .78, bx + rw * 1.15, byy - hh * .35, bx + rw * .55, byy); c.close_path()
    c.set_source_rgb(*col); c.fill(); c.restore()
hoju(0, CX, TOP); hoju(CX, S, hx("b4ae a2".replace(" ", "")))
out = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/icon/icon-1024.png"
surf.write_to_png(out)
# üst boşluk ölçümü
bx, byy = P(0, 0, by); print("finial top y", round(byy - hh), "of", S, "gap", round((byy - hh) / S * 100, 1), "%")
