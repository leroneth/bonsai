import cairocffi as cairo, sys
S = 1024
def hx(h): h = h.lstrip("#"); return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4))
WHITE, LIGHT = hx("fbfaf5"), hx("ffcb3d")
surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(surf)
g = cairo.LinearGradient(0, 0, 0, S); g.add_color_stop_rgb(0, *hx("62a050")); g.add_color_stop_rgb(1, *hx("3a6a33")); c.set_source(g); c.paint()
def fill(col, rd):
    c.set_source_rgb(*col); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_width(rd); c.fill_preserve(); c.stroke()
def poly(pts, col, rd=16):
    c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.close_path(); fill(col, rd)
V = 16  # 45° ipucu: ön köşe ortada, yatay kenarlar ortaya doğru iner
# boyun
poly([(420, 660), (604, 660), (604, 1100), (420, 1100)], WHITE, 12)
# tabla (ön köşesi ortada aşağı)
poly([(290, 598), (512, 598 + V), (734, 598), (734, 652), (512, 652 + V), (290, 652)], WHITE, 26)
# ışık haznesi
poly([(358, 420), (512, 420 + V), (666, 420), (666, 604), (512, 604 + V), (358, 604)], WHITE, 18)
# iki cam: ortadaki beyaz direk ayırır
poly([(392, 446), (494, 446 + V * .66), (494, 584 + V * .66), (392, 584)], LIGHT, 14)
poly([(530, 446 + V * .66), (632, 446), (632, 584), (530, 584 + V * .66)], LIGHT, 14)
# çatı altı başlık
poly([(388, 396), (512, 396 + V * .8), (636, 396), (636, 428), (512, 428 + V * .8), (388, 428)], WHITE, 14)
# çatı: içbükey yamaçlar, kalkık uçlar, alt kenarda ortada ön köşe
c.move_to(150, 340)                                    # sol uç (kısa, yuvarlak kalkık)
c.curve_to(262, 336, 384, 300, 466, 252)               # dolgun sol yamaç
c.line_to(558, 252)                                    # tepe sırtı
c.curve_to(640, 300, 762, 336, 874, 340)
c.curve_to(884, 366, 868, 392, 838, 400)               # sağ ucun altı
c.curve_to(726, 400, 610, 410, 512, 432)               # alt kenar ortada ön köşe
c.curve_to(414, 410, 298, 400, 186, 400)
c.curve_to(156, 392, 140, 366, 150, 340); c.close_path(); fill(WHITE, 30)
# tepe: boğaz + soğan topuz
poly([(480, 226), (544, 226), (544, 258), (480, 258)], WHITE, 12)
bx, by, rw, hh = 512, 230, 64, 88
c.move_to(bx - rw * .62, by); c.curve_to(bx - rw * 1.3, by - hh * .42, bx - rw * .88, by - hh * .84, bx, by - hh)
c.curve_to(bx + rw * .88, by - hh * .84, bx + rw * 1.3, by - hh * .42, bx + rw * .62, by); c.close_path(); fill(WHITE, 14)
surf.write_to_png(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/icon/icon3-1024.png")
print("top gap %", round((by - hh - 7) / S * 100, 1))
