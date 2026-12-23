/* zemin.js — bahçe zemini: yol boyunca tırmıklanmış çakıl, kaide/fener çevresinde halkalar, kenarda dere taşı şeridi,
   dışarıda sarıya çalan yosun çimi (Bonsai Empire), öbek öbek süs çimi, sonbaharda birkaç düşmüş yaprak.
   Biçim dili Tiny Glade: yumuşak tane, okunur tırmık sırtları, yastık gibi hafif kabarık yosun kenarı.

   makeGround(ctx) → { group, dispose, heightAt(x,z), info(x,z), materials, setSeason(season), stats }
   ctx = { THREE, at, nrm, tan, PL, zones, season, rng, fx? }
     at/nrm/tan/PL: garden.js'teki yol fonksiyonları; zones: [{ c: Vector3, r0, R }] (tırmık halkaları)
     fx: havafx.js'teki fx verilirse zemin malzemeleri kar/ıslaklık için kendiliğinden yamalanır.
   Bütün dokular açılışta bir kez üretilir ve önbellekte kalır (mevsim yalnız renk uniform'larını değiştirir). */
import { noiseTexture, tileFbm, tileNoise, dataTex } from "./havafx.js";

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- dokular (önbellekli) ---------- */
let TEX = null;
// döşenebilir Voronoi: her hücrede bir tane/taş. F1, F2-F1 (kenar), hücre kimliği ve merkez yönü
function voronoi(N, G, seed, jit = .8) {
  const r = rngOf(seed), px = new Float32Array(G * G), py = new Float32Array(G * G), id = new Float32Array(G * G);
  for (let i = 0; i < G * G; i++) { px[i] = .5 + (r() - .5) * jit; py[i] = .5 + (r() - .5) * jit; id[i] = r(); }
  const F1 = new Float32Array(N * N), E = new Float32Array(N * N), ID = new Float32Array(N * N), DX = new Float32Array(N * N), DY = new Float32Array(N * N), c = G / N, wrap = new Int32Array(G + 2);
  for (let i = -1; i <= G; i++) wrap[i + 1] = (i + G) % G;
  for (let y = 0; y < N; y++) { const gy = (y + .5) * c, cy = Math.floor(gy);
    for (let x = 0; x < N; x++) { const gx = (x + .5) * c, cx = Math.floor(gx); let d1 = 9, d2 = 9, b = 0, bx = 0, by = 0;
      for (let j = -1; j <= 1; j++) { const row = wrap[cy + j + 1] * G, qy = cy + j;
        for (let i = -1; i <= 1; i++) { const qx = cx + i, k = row + wrap[qx + 1], dx = qx + px[k] - gx, dy = qy + py[k] - gy, d = dx * dx + dy * dy;
          if (d < d1) { d2 = d1; d1 = d; b = id[k]; bx = dx; by = dy; } else if (d < d2) d2 = d; } }
      const o = y * N + x, f1 = Math.sqrt(d1); F1[o] = f1; E[o] = Math.sqrt(d2) - f1; ID[o] = b; DX[o] = bx; DY[o] = by; } }
  return { F1, E, ID, DX, DY };
}
function normalsInto(out, off, H, N, k) { // yükseklikten normal (döşenir) → iki kanal
  for (let y = 0; y < N; y++) { const yu = ((y + N - 1) % N) * N, yd = ((y + 1) % N) * N, yr = y * N;
    for (let x = 0; x < N; x++) { const xl = (x + N - 1) % N, xr = (x + 1) % N;
      let nx = (H[yr + xl] - H[yr + xr]) * k, ny = (H[yu + x] - H[yd + x]) * k; const l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const i = (yr + x) * 4 + off; out[i] = (nx * l * .5 + .5) * 255; out[i + 1] = (ny * l * .5 + .5) * 255; } }
}
function hexRGB(h) { return [(h >> 16 & 255), (h >> 8 & 255), (h & 255)]; }
function makeTextures() {
  if (TEX) return TEX; const t0 = performance.now();
  // ÇAKIL: 512 px = 1 m; ince (~1.2 cm), yuvarlak, düşük kontrastlı taneler; aralar yalnız hafifçe koyu (parke taşı gibi değil)
  const N = 512, gA = new Uint8Array(N * N * 4), det = new Uint8Array(N * N * 4), H = new Float32Array(N * N);
  { const V = voronoi(N, 80, 7, .9), pal = [0xd8d1c2, 0xd0c8b7, 0xc8c3b8, 0xe0dbcf, 0xc2bbad, 0xd4cbb9, 0xcdc8bf, 0xb8b2a6].map(hexRGB);
    for (let o = 0; o < N * N; o++) { const f1 = V.F1[o], e = V.E[o], id = V.ID[o], c = pal[(id * pal.length * .999) | 0];
      const ee = e < .18 ? e / .18 : 1, edge = ee * ee * (3 - 2 * ee), h = Math.max(0, 1 - f1 * f1 * 1.5) * edge;
      const k = (.9 + .1 * h + (id - .5) * .05) * (.88 + .12 * edge) * (1 - .05 * (V.DY[o] * h)); H[o] = h;
      gA[o * 4] = c[0] * k; gA[o * 4 + 1] = c[1] * k; gA[o * 4 + 2] = c[2] * k; gA[o * 4 + 3] = h * 255; }
    normalsInto(det, 0, H, N, 1.6); }
  // DERE TAŞI: 256 px = .9 m; iri, yuvarlak, karışık renkli taşlar; aralar koyu toprak. RGB renk, A yükseklik; pebN: RG normal
  const P = 256, pA = new Uint8Array(P * P * 4), pN = new Uint8Array(P * P * 4), PH = new Float32Array(P * P);
  { const V = voronoi(P, 21, 19, .75), pal = [0xcbbda6, 0xb7ad9b, 0xd8cfbf, 0xaaa193, 0xc0aa8e, 0xe2dacb, 0xc6bcab, 0xb0a28c, 0x9e968a].map(hexRGB), gapC = [92, 86, 68];
    for (let o = 0; o < P * P; o++) { const e = V.E[o], f1 = V.F1[o], id = V.ID[o], c = pal[(id * pal.length * .999) | 0];
      const t = f1 / (f1 + e * .5 + 1e-4), h = Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6))) * Math.min(1, e / .05); // yuvarlak, yastık gibi dere taşı
      const sx = V.DX[o] * t, sy = V.DY[o] * t, lit = clamp(.78 + .32 * h - .35 * (sx * .55 + sy * .85) * h, 0, 1.15); // üstten-soldan ışık (boyalı his)
      const k = lit * (.93 + .14 * id), m = e < .035 ? e / .035 : 1;
      for (let ci = 0; ci < 3; ci++) pA[o * 4 + ci] = clamp(lerp(gapC[ci], c[ci] * k, m), 0, 255); pA[o * 4 + 3] = h * 255; PH[o] = h; }
    normalsInto(pN, 0, PH, P, 3); }
  // YOSUN: 256 px = 2.4 m. R: açık/koyu, G: sarıya kayma, BA: yumuşak kabarcık normali
  const M = 256, mA = new Uint8Array(M * M * 4), MH = new Float32Array(M * M);
  { const lum = tileFbm(6, 3, 101), hue = tileFbm(3, 2, 131), bump = tileFbm(24, 2, 151), cl = tileNoise(64, 171);
    const L = new Float32Array(M * M), Hu = new Float32Array(M * M);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const u = x / M, v = y / M, o = y * M + x, b = bump(u, v), c2 = cl(u * 64, v * 64);
      L[o] = lum(u, v) * .7 + b * .2 + c2 * .1; Hu[o] = hue(u, v); MH[o] = b * .65 + c2 * .35; }
    let lo = 9, hi = -9, l2 = 9, h2 = -9; for (let o = 0; o < M * M; o++) { lo = Math.min(lo, L[o]); hi = Math.max(hi, L[o]); l2 = Math.min(l2, Hu[o]); h2 = Math.max(h2, Hu[o]); }
    for (let o = 0; o < M * M; o++) { mA[o * 4] = (L[o] - lo) / (hi - lo) * 255; mA[o * 4 + 1] = (Hu[o] - l2) / (h2 - l2) * 255; }
    normalsInto(mA, 2, MH, M, 1.2); }
  // YAPRAK (sonbahar): 64 px akçaağaç yaprağı, beyaz; renk örnekten gelir
  const Lf = 64, lA = new Uint8Array(Lf * Lf * 4);
  for (let y = 0; y < Lf; y++) for (let x = 0; x < Lf; x++) { const dx = (x + .5) / Lf * 2 - 1, dy = (y + .5) / Lf * 2 - 1, a = Math.atan2(dy, dx), r = Math.sqrt(dx * dx + dy * dy);
    const lobe = .55 + .4 * Math.pow(Math.abs(Math.cos(a * 2.5)), 1.6), stem = Math.abs(dx) < .06 && dy > 0 && dy < .95; const o = (y * Lf + x) * 4;
    const ins = r < lobe * .95 || stem, vein = Math.abs(Math.sin(a * 2.5)) < .08 && r < lobe * .8;
    lA[o] = lA[o + 1] = lA[o + 2] = vein ? 200 : 255 - r * 50; lA[o + 3] = ins ? 255 : 0; }
  TEX = { grav: dataTex(gA, N, N, true), det: dataTex(det, N, N), peb: dataTex(pA, P, P, true), pebN: dataTex(pN, P, P), moss: dataTex(mA, M, M), leaf: dataTex(lA, Lf, Lf, true), noise: noiseTexture() };
  TEX.leaf.wrapS = TEX.leaf.wrapT = 1001; // ClampToEdge
  TEX.ms = performance.now() - t0; return TEX;
}

/* ---------- mevsim renkleri (sRGB) ---------- */
const PAL = {
  spring: { light: 0xb9cc5e, dark: 0x6d8634, yel: 0xcfd067, grav: 0xffffff, tuft: [0x3f5a2b, 0x6f8a3e], orn: [0x8fa548, 0xc3c865] },
  summer: { light: 0xbcc65e, dark: 0x6b7c35, yel: 0xd2c862, grav: 0xffffff, tuft: [0x3a5227, 0x66803a], orn: [0x8a9f44, 0xbcc25e] },
  autumn: { light: 0xadac52, dark: 0x66682f, yel: 0xc4ad55, grav: 0xfcfaf6, tuft: [0x3f5027, 0x6f7a3a], orn: [0xa69548, 0xd0b067] },
  winter: { light: 0x8f8d5a, dark: 0x5b5a38, yel: 0x9c8f5c, grav: 0xf4f3f2, tuft: [0x3c4a2c, 0x67704a], orn: [0x9a8a5e, 0xbfae84] },
};

/* ---------- zemin gölgelendiricisi ---------- */
const G_VERT_HEAD = `attribute vec4 aG; attribute vec4 aZ; attribute vec4 aI;
varying vec4 vG; varying vec4 vZ; varying vec4 vI; varying vec3 vGW;
`;
const G_VERT = `vG = aG; vZ = aZ; vI = aI; vGW = (modelMatrix * vec4(transformed, 1.)).xyz;
`;
const G_FRAG_HEAD = `varying vec4 vG; varying vec4 vZ; varying vec4 vI; varying vec3 vGW;
uniform sampler2D uGrav; uniform sampler2D uPeb; uniform sampler2D uPebN; uniform sampler2D uDet; uniform sampler2D uMoss; uniform sampler2D uGNoise;
uniform vec3 uMossL; uniform vec3 uMossD; uniform vec3 uMossY; uniform vec3 uGravT; uniform float uRake; uniform float uSheen;
`;
// map_fragment yerine: üç yüzey karışır, tırmık sırtları burada hesaplanır
const G_FRAG_MAP = `
vec2 gp = vGW.xz;
vec4 gA = texture2D(uGNoise, gp * .137);
vec4 gB = texture2D(uGNoise, gp * .61 + vec2(.13, .71));
float gJ = (gB.g - .5) * .6 + (gA.b - .5) * .45;
float gMoss = smoothstep(.47, .53, vG.x + gJ * .32);
float gPeb = smoothstep(.45, .55, vG.y + gJ * .28) * (1. - gMoss);
float gGrav = (1. - gMoss) * (1. - gPeb);
// çakıl + tırmık
vec4 gv = texture2D(uGrav, gp);
vec4 gdn = texture2D(uDet, gp);
float zvar = max(vI.w - vI.z * vI.z, 0.);
float zcons = 1. - smoothstep(.002, .02, zvar);
vec2 zd = gp - vZ.xy; float rho = length(zd);
float zin = step(.01, vZ.w) * (1. - smoothstep(vZ.w - .012, vZ.w + .012, rho));
float ringW = zcons * zin * smoothstep(vZ.z - .01, vZ.z + .03, rho);
float lineW = vG.w * (1. - zin * zcons);
const float SP = .085;
float uL = vG.z / SP, uR = max(rho - vZ.z, 0.) / SP;
float aaL = 1. - smoothstep(.2, .45, fwidth(uL)), aaR = 1. - smoothstep(.2, .45, fwidth(uR));
float wl = lineW * aaL * gGrav, wr = ringW * aaR * gGrav;
float cL = cos(6.2832 * uL), cR = cos(6.2832 * uR);
float hL = .5 + .5 * cL, hR = .5 + .5 * cR;
float rh = .5 + (hL - .5) * wl + (hR - .5) * wr;
// eğim: h = .5+.5cos(2πu) → dh/du = -π sin(2πu); dünya eğimi = dh/du / SP * genlik
vec2 gP = -vI.xy * (-3.1416 * sin(6.2832 * uL) / SP * uRake) * wl - (zd / max(rho, 1e-3)) * (-3.1416 * sin(6.2832 * uR) / SP * uRake) * wr;
gP += (gdn.rg * 2. - 1.) * .45 * gGrav * (.6 + .4 * rh);
vec3 gCol = gv.rgb * uGravT * (.95 + .1 * gA.g) * (1. + (rh - .5) * .3);
gCol *= 1. - .1 * smoothstep(.3, .5, vG.y + gJ * .2) * gGrav; // yosuna yakın çakıl biraz kirli
// dere taşı
vec4 pv = texture2D(uPeb, gp * 1.11);
vec4 pdn = texture2D(uPebN, gp * 1.11);
gP += (pdn.rg * 2. - 1.) * .9 * gPeb;
vec3 pCol = pv.rgb * (.92 + .12 * gA.a);
// yosun
vec4 mv = texture2D(uMoss, gp * .42);
vec4 mv2 = texture2D(uMoss, gp * .095 + vec2(.37, .11));
float ml = mv.r * .55 + mv2.r * .45;
vec3 mCol = mix(uMossD, uMossL, smoothstep(.12, .88, ml));
mCol = mix(mCol, uMossY, smoothstep(.5, .95, mv2.g) * .45);
mCol *= .8 + .36 * gA.r;
mCol *= .86 + .14 * smoothstep(.5, .7, vG.x + gJ * .3); // çakıl kenarında yosun biraz koyu (kenar gölgesi)
gP += (mv.ba * 2. - 1.) * .8 * gMoss;
diffuseColor.rgb *= gCol * gGrav + pCol * gPeb + mCol * gMoss;
float gRough = .93 * gGrav + .62 * gPeb + 1. * gMoss;
#ifdef HFX
hfxStick = .3 * gGrav + .45 * gPeb + .72 * gMoss;
hfxRidge = mix(.5, rh, gGrav);
hfxPuddle = gGrav + .7 * gPeb + .2 * gMoss;
hfxPorous = gGrav * .9 + gPeb * .55 + gMoss * .8;
#endif
`;

/* ---------- ana işlev ---------- */
export function makeGround(ctx) {
  const T0 = performance.now(), { THREE, at, nrm, tan, PL } = ctx, zones = (ctx.zones || []).filter(z => z && z.c && z.R > 0), season = PAL[ctx.season] ? ctx.season : "summer";
  const R = ctx.rng || rngOf(4242), tex = makeTextures(), texMs = tex.ms; tex.ms = 0;
  const group = new THREE.Group(); group.name = "zemin";

  /* yol çoklu çizgisi: girişin 10 m gerisinden evin önüne kadar (sonu düz uzatılır) */
  const S0 = -10, S1 = PL + 12, DS = .25, NSP = Math.ceil((S1 - S0) / DS) + 1, PX = new Float32Array(NSP), PZ = new Float32Array(NSP), PS = new Float32Array(NSP);
  { const pe = at(PL), te = tan(PL); for (let i = 0; i < NSP; i++) { const s = S0 + i * DS; PS[i] = s; const p = s <= PL ? at(s) : pe.clone().addScaledVector(te, s - PL); PX[i] = p.x; PZ[i] = p.z; } }
  const CK = 6, EX = new Float32Array(NSP), EZ = new Float32Array(NSP), IL = new Float32Array(NSP); // kaba arama: 1.5 m'de bir
  for (let i = 0; i < NSP - 1; i++) { EX[i] = PX[i + 1] - PX[i]; EZ[i] = PZ[i + 1] - PZ[i]; IL[i] = 1 / Math.max(1e-9, EX[i] * EX[i] + EZ[i] * EZ[i]); }
  function near(x, z) { // en yakın yol noktası: s, işaretli yanal uzaklık d, yanal birim yön
    let bi = 0, bd = 1e18; for (let i = 0; i < NSP; i += CK) { const dx = x - PX[i], dz = z - PZ[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } }
    const a = Math.max(0, bi - CK - 2), b = Math.min(NSP - 2, bi + CK + 2); let best = 1e18, bs = 0, bx = 0, bz = 0, bk = a;
    for (let i = a; i <= b; i++) { const ax = PX[i], az = PZ[i], ex = EX[i], ez = EZ[i]; let t = ((x - ax) * ex + (z - az) * ez) * IL[i]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + ex * t, qz = az + ez * t, d = (x - qx) * (x - qx) + (z - qz) * (z - qz); if (d < best) { best = d; bs = PS[i] + t * DS; bx = qx; bz = qz; bk = i; } }
    const il = Math.sqrt(IL[bk]), tx = EX[bk] * il, tz = EZ[bk] * il;
    const dist = Math.sqrt(best), nx = -tz, nz = tx, side = (x - bx) * nx + (z - bz) * nz;
    const lx = dist > 1e-4 ? (x - bx) / dist : nx * (side < 0 ? -1 : 1), lz = dist > 1e-4 ? (z - bz) / dist : nz * (side < 0 ? -1 : 1);
    return { s: bs, d: side, dist, lx, lz, ad: 0, gd: 0, zone: null, inAny: false };
  }
  // yosun kenarının yoldan uzaklığı: 2.0–2.9 m, doğal dalgalı; yolun sonunda eve giden dar bir şerit
  const n1 = tileNoise(64, 9), n2 = tileNoise(64, 13), mound = tileFbm(8, 3, 17), wob = tileNoise(32, 29);
  const edgeAt = s => { let e = 2.45 + .62 * (n1(s * .31 + 3, 1.5) - .5) + .22 * (n2(s * 1.1 + 7, 2.5) - .5); if (s > PL + .6) e = lerp(e, 1.25, sstep(PL + .6, PL + 3, s)); return e; };
  const BW = .28; // dere taşı şeridi genişliği
  const ZR = zones.map((z, i) => ({ x: z.c.x, z: z.c.z, r0: z.r0, R: z.R, Rg: z.R + .24, id: i + 1, cut: (z.R + 2.6) * (z.R + 2.6) }));
  function info(x, z) {
    const p = near(x, z), ad = Math.abs(p.d); let gd = (p.s < S0 + .5 || p.s > S1 - .5 ? p.dist : ad) - edgeAt(p.s);
    // halka bölgesi: içinde olunan en küçük bölge; hiçbirinin içinde değilse kenarına en yakın olan (yalnız yakındakiler)
    let inW = null, outW = null, wk = 1e9, w = -1;
    for (let k = 0; k < ZR.length; k++) { const q = ZR[k], dx = x - q.x, dz = z - q.z, r2 = dx * dx + dz * dz; if (r2 > q.cut) continue;
      const rho = Math.sqrt(r2); if (w < 0) w = (wob(x * 1.6 + 8, z * 1.6 + 8) - .5) * .22 + 1;
      const g = rho - q.Rg - (w - 1); if (g < gd) gd = g;
      if (rho < q.R) { if (!inW || q.R < inW.R) inW = q; } else { const kk = rho - q.R; if (kk < wk) { wk = kk; outW = q; } } }
    p.ad = ad; p.gd = gd; p.zone = inW || outW; p.inAny = !!inW; return p;
  }
  function heightAt(x, z, I) {
    I = I || info(x, z); const gd = I.gd;
    if (gd < 0) return 0; if (gd < BW) return .004 * sstep(0, .1, gd);
    let y = .03 * sstep(BW + .02, BW + .42, gd);
    y += (mound(x / 32, z / 32) - .5) * .16 * sstep(BW + .6, BW + 1.8, gd) * (1 - sstep(3.6, 4.2, I.ad)); // yosunda yumuşak tümsekler (çit/duvar dibi düz)
    return Math.max(.004, y) * (1 - sstep(6.2, 7, I.dist));
  }

  /* ---- ızgara: dünya ekseninde 0.2 m; yoldan 7 m ötesi atılır (oraya düz, alçak bir yosun düzlemi) ---- */
  const H = .2, CUT = 7.0; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < NSP; i++) { x0 = Math.min(x0, PX[i]); x1 = Math.max(x1, PX[i]); z0 = Math.min(z0, PZ[i]); z1 = Math.max(z1, PZ[i]); }
  x0 = Math.floor((x0 - CUT - .4) / H) * H; z0 = Math.floor((z0 - CUT - .4) / H) * H; x1 += CUT + .4; z1 += CUT + .4;
  const NX = Math.ceil((x1 - x0) / H) + 1, NZ = Math.ceil((z1 - z0) / H) + 1, NV = NX * NZ;
  const pos = new Float32Array((NV + 4) * 3), nor = new Float32Array((NV + 4) * 3), aG = new Float32Array((NV + 4) * 4), aZ = new Float32Array((NV + 4) * 4), aI = new Float32Array((NV + 4) * 4), dist = new Float32Array(NV), Y = new Float32Array(NV);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const v = j * NX + i, x = x0 + i * H, z = z0 + j * H, I = info(x, z); dist[v] = I.dist;
    if (I.dist > CUT + .3) { pos[v * 3] = x; pos[v * 3 + 2] = z; aG[v * 4] = 1; continue; }
    const y = heightAt(x, z, I); Y[v] = y; pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    const zn = I.zone, inside = I.inAny;
    let lw = sstep(.5, .68, I.ad) * clamp(-I.gd / .14, 0, 1) * (inside ? 0 : 1); if (I.s < -8 || I.s > PL + 1) lw = 0; // girişin çok gerisi ve ev şeridi: düz tırmık yok
    aG[v * 4] = clamp((I.gd - BW) / .4 + .5, 0, 1); aG[v * 4 + 1] = clamp(I.gd / .4 + .5, 0, 1); aG[v * 4 + 2] = I.ad; aG[v * 4 + 3] = lw;
    if (zn) { aZ[v * 4] = zn.x; aZ[v * 4 + 1] = zn.z; aZ[v * 4 + 2] = zn.r0; aZ[v * 4 + 3] = zn.R; aI[v * 4 + 2] = zn.id; aI[v * 4 + 3] = zn.id * zn.id; }
    aI[v * 4] = I.lx; aI[v * 4 + 1] = I.lz; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const v = j * NX + i, yl = Y[j * NX + Math.max(0, i - 1)], yr = Y[j * NX + Math.min(NX - 1, i + 1)], yu = Y[Math.max(0, j - 1) * NX + i], yd = Y[Math.min(NZ - 1, j + 1) * NX + i];
    let nx = (yl - yr) / (2 * H), nz = (yu - yd) / (2 * H); const l = Math.sqrt(nx * nx + 1 + nz * nz); nor[v * 3] = nx / l; nor[v * 3 + 1] = 1 / l; nor[v * 3 + 2] = nz / l; }
  const idx = [];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
    if (Math.min(dist[a], dist[b], dist[c], dist[d]) > CUT) continue; idx.push(a, c, b, b, c, d); }
  // dışarıdaki düz yosun düzlemi: aynı ağın 4 köşesi (tek çizim)
  { const E = 160, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, yy = -.012; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], k) => { const v = NV + k; pos[v * 3] = cx + sx * E; pos[v * 3 + 1] = yy; pos[v * 3 + 2] = cz + sz * E; nor[v * 3 + 1] = 1; aG[v * 4] = 1; aG[v * 4 + 1] = 1; aI[v * 4] = 1; });
    idx.push(NV, NV + 2, NV + 1, NV + 1, NV + 2, NV + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("aG", new THREE.BufferAttribute(aG, 4)); geo.setAttribute("aZ", new THREE.BufferAttribute(aZ, 4)); geo.setAttribute("aI", new THREE.BufferAttribute(aI, 4));
  geo.setIndex(NV + 4 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); geo.computeBoundingSphere();

  const pal = PAL[season], U = {
    uGrav: { value: tex.grav }, uPeb: { value: tex.peb }, uPebN: { value: tex.pebN }, uDet: { value: tex.det }, uMoss: { value: tex.moss }, uGNoise: { value: tex.noise },
    uMossL: { value: new THREE.Color(pal.light) }, uMossD: { value: new THREE.Color(pal.dark) }, uMossY: { value: new THREE.Color(pal.yel) }, uGravT: { value: new THREE.Color(pal.grav) }, uRake: { value: .0085 }, uSheen: { value: .55 } };
  const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  gm.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = G_VERT_HEAD + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + G_VERT);
    sh.fragmentShader = G_FRAG_HEAD + sh.fragmentShader.replace("#include <map_fragment>", G_FRAG_MAP)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= gRough;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(gP.x, 0., gP.y, 0.)).xyz);")
      // yosunda kadife parıltı: yatık bakışta ortam ışığıyla hafif aydınlanır (gece kendiliğinden söner)
      .replace("#include <opaque_fragment>", "outgoingLight += (reflectedLight.indirectDiffuse * 1.4 + reflectedLight.directDiffuse * .35) * gMoss * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.2) * uSheen;\n#include <opaque_fragment>"); };
  gm.customProgramCacheKey = () => "zemin-ground-v2";
  const ground = new THREE.Mesh(geo, gm); ground.receiveShadow = true; ground.userData.noSnowShadow = true; ground.name = "zemin-ground"; group.add(ground);

  /* ---- dere taşları (3B): şeridin üstünde, siluet versin; tek InstancedMesh ---- */
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), col = new THREE.Color();
  const pebG = new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2); // üst yarım küre: 35 üçgen
  { const p = pebG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y * (1 - .25 * y * y)); } pebG.computeVertexNormals(); }
  const pebM = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0 });
  const PAL_P = [0xcbbda6, 0xb7ad9b, 0xd8cfbf, 0xaaa193, 0xc0aa8e, 0xe2dacb, 0xc6bcab, 0x9c9385];
  // yol çoklu çizgisinden hızlı örnek: i → nokta ve yanal birim yön
  const PI0 = Math.round((-2 - S0) / DS), PI1 = Math.round((PL + 1 - S0) / DS);
  const lateral = (i, side, off) => { const j = Math.min(i, NSP - 2), ex = PX[j + 1] - PX[j], ez = PZ[j + 1] - PZ[j], l = Math.sqrt(ex * ex + ez * ez) || 1; return [PX[i] - ez / l * side * off, PZ[i] + ex / l * side * off]; };
  const pebs = [];
  for (let tries = 0; tries < 2600 && pebs.length < 760; tries++) {
    const i = PI0 + ((R() * (PI1 - PI0)) | 0), side = R() < .5 ? -1 : 1, off = edgeAt(PS[i]) + R() * (BW + .1) - .05, [x, z] = lateral(i, side, off), I = info(x, z);
    if (I.gd < -.02 || I.gd > BW + .04) continue;
    const r = .022 + Math.pow(R(), 1.6) * .045; pebs.push([x, z, r, I]); }
  // halka bölgelerinin çevresindeki şerit için ek örnekler (yay boyunca)
  for (const q of ZR) for (let k = 0; k < 30 && pebs.length < 980; k++) { const a = R() * 6.283, rr = q.Rg + R() * BW, x = q.x + Math.cos(a) * rr, z = q.z + Math.sin(a) * rr, I = info(x, z);
    if (I.gd < -.02 || I.gd > BW + .04) continue; pebs.push([x, z, .022 + Math.pow(R(), 1.6) * .045, I]); }
  const pebI = new THREE.InstancedMesh(pebG, pebM, pebs.length);
  pebs.forEach(([x, z, r, I], i) => { const hy = r * (.38 + R() * .22); tmpE.set((R() - .5) * .25, R() * 6.283, (R() - .5) * .25); tmpQ.setFromEuler(tmpE);
    tmpS.set(r, hy, r * (.62 + R() * .3)); tmpP.set(x, heightAt(x, z, I) - hy * .25, z); tmpM.compose(tmpP, tmpQ, tmpS); pebI.setMatrixAt(i, tmpM);
    col.setHex(PAL_P[Math.floor(R() * PAL_P.length)]); col.multiplyScalar(.9 + R() * .15); pebI.setColorAt(i, col); });
  pebI.computeBoundingSphere(); pebI.receiveShadow = true; pebI.name = "zemin-pebbles"; group.add(pebI);

  /* ---- süs çimi öbekleri (mondo/ophiopogon + birkaç açık renkli hakone): kavisli yaprak şeritleri ---- */
  const tuftG = (() => { const P = [], Nn = [], C = [], I = [], rb = rngOf(311), NB = 44, SEG = 2;
    for (let b = 0; b < NB; b++) { const a = rb() * 6.283, rr = Math.sqrt(rb()), r0 = rr * .075, L = .15 + rb() * .13 + (1 - rr) * .06, out = .2 + .75 * rr + (rb() - .5) * .2, w = .006 + rb() * .0035;
      const dx = Math.cos(a), dz = Math.sin(a), bx = dx * r0, bz = dz * r0, base = P.length / 3, px = -dz, pz = dx; // yaprak düzlemi teğet yönde
      for (let k = 0; k <= SEG; k++) { const t = k / SEG, rise = Math.sin(t * 1.3) / Math.sin(1.3) * L * (1 - out * .45), spread = L * out * (t * .4 + t * t * .6);
        const cx = bx + dx * spread, cz = bz + dz * spread, cy = rise - out * L * .3 * t * t * t, ww = w * (1 - t * .9);
        const nx = dx * (.25 + .5 * t), ny = 1, nz = dz * (.25 + .5 * t), nl = Math.sqrt(nx * nx + 1 + nz * nz); // yumuşak gölgeleme için yukarı-dışa normal
        for (const sgn of [-1, 1]) { P.push(cx + px * ww * sgn, cy, cz + pz * ww * sgn); Nn.push(nx / nl, ny / nl, nz / nl); const g = .32 + .68 * Math.pow(t, .8); C.push(g, g, g); } }
      for (let k = 0; k < SEG; k++) { const q = base + k * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; })();
  const tuftM = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .78, metalness: 0 });
  tuftM.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", "")); };
  tuftM.customProgramCacheKey = () => "zemin-tuft-v1";
  const tufts = [];
  for (let tries = 0; tries < 2400 && tufts.length < 260; tries++) {
    const i = PI0 + ((R() * (PI1 - PI0)) | 0), side = R() < .5 ? -1 : 1, e0 = edgeAt(PS[i]) + BW + .12, off = e0 + R() * Math.max(.1, 4.45 - e0), [x, z] = lateral(i, side, off), I = info(x, z);
    if (I.gd < BW + .1 || I.ad > 4.45) continue; // duvar/çitin içine girmesin
    const nearB = I.gd < BW + .5, edge = sstep(3.3, 4.4, I.ad);
    if (R() > (nearB ? .42 : .08 + .85 * edge)) continue;
    tufts.push([x, z, I]);
    if (R() < .45) { const a = R() * 6.283, rr = .17 + R() * .12, x2 = x + Math.cos(a) * rr, z2 = z + Math.sin(a) * rr, I2 = info(x2, z2); if (I2.gd > BW + .1 && I2.ad < 4.45) tufts.push([x2, z2, I2]); } // öbekler küme küme
  }
  const tuftI = new THREE.InstancedMesh(tuftG, tuftM, Math.max(1, tufts.length)); tuftI.count = tufts.length;
  // her öbeğin türü ve renk payı bir kez seçilir; mevsim değişince yalnız renk yeniden hesaplanır
  const tk = tufts.map(() => ({ orn: R() < .14, t: R(), m: R() }));
  tufts.forEach(([x, z, I], i) => { const orn = tk[i].orn, sc = orn ? 1.25 + R() * .4 : .75 + R() * .55;
    tmpE.set((R() - .5) * .1, R() * 6.283, (R() - .5) * .1); tmpQ.setFromEuler(tmpE); tmpS.set(sc * (1 + (R() - .5) * .2), sc * (orn ? 1.15 : .85 + R() * .3), sc); tmpP.set(x, heightAt(x, z, I) - .01, z);
    tmpM.compose(tmpP, tmpQ, tmpS); tuftI.setMatrixAt(i, tmpM); });
  const tuftColors = p => { tufts.forEach((_, i) => { const { orn, t, m } = tk[i], c = orn ? p.orn : p.tuft; col.setHex(c[0]).lerp(new THREE.Color(c[1]), t * .7).multiplyScalar(.9 + m * .2); tuftI.setColorAt(i, col); });
    if (tuftI.instanceColor) tuftI.instanceColor.needsUpdate = true; };
  tuftColors(pal);
  tuftI.computeBoundingSphere(); tuftI.receiveShadow = true; tuftI.name = "zemin-tufts"; group.add(tuftI);

  /* ---- sonbahar yaprakları: az sayıda, yere yatık ---- */
  let leafI = null, leafM = null;
  if (season === "autumn") {
    const lg = new THREE.PlaneGeometry(.1, .1); lg.rotateX(-Math.PI / 2);
    leafM = new THREE.MeshStandardMaterial({ map: tex.leaf, alphaTest: .5, side: THREE.DoubleSide, roughness: .7 });
    const LC = [0xc7422a, 0xe1622c, 0xad3224, 0xe79a35, 0xd8b048, 0x9a3a22, 0xb5652e], L = [], spots = ctx.leafSpots || [];
    // ctx.leafSpots verilirse ([{x, z, r}] akçaağaç gövdeleri) yaprakların çoğu onların altına düşer
    for (let tries = 0; tries < 3000 && L.length < 340; tries++) { let x, z;
      if (spots.length && R() < .7) { const sp = spots[(R() * spots.length) | 0], a = R() * 6.283, rr = Math.sqrt(R()) * (sp.r || 2); x = sp.x + Math.cos(a) * rr; z = sp.z + Math.sin(a) * rr; }
      else { const i = PI0 + ((R() * (PI1 - PI0)) | 0), [lx, lz] = lateral(i, R() < .5 ? -1 : 1, .3 + R() * 4.1); x = lx + (R() - .5) * .4; z = lz + (R() - .5) * .4; }
      const I = info(x, z); if (I.ad > 4.4) continue; if (I.gd < 0 && R() < .5) continue; L.push([x, z, I]); }
    leafI = new THREE.InstancedMesh(lg, leafM, L.length);
    L.forEach(([x, z, I], i) => { tmpE.set((R() - .5) * .5, R() * 6.283, (R() - .5) * .5); tmpQ.setFromEuler(tmpE); const sc = .65 + R() * .6; tmpS.set(sc, 1, sc); tmpP.set(x, heightAt(x, z, I) + .006, z); tmpM.compose(tmpP, tmpQ, tmpS); leafI.setMatrixAt(i, tmpM);
      col.setHex(LC[Math.floor(R() * LC.length)]).multiplyScalar(.8 + R() * .3); leafI.setColorAt(i, col); });
    leafI.computeBoundingSphere(); leafI.receiveShadow = true; leafI.name = "zemin-leaves"; group.add(leafI);
  }

  if (ctx.fx) { ctx.fx.patch(gm, { ground: true }); ctx.fx.patch(pebM, { stick: .5, porous: .55, puddle: 0 }); ctx.fx.patch(tuftM, { foliage: true, stick: .6, porous: .25 }); if (leafM) ctx.fx.patch(leafM, { stick: .6, porous: .4 }); }

  function setSeason(s) { const p = PAL[s] || PAL.summer; U.uMossL.value.set(p.light); U.uMossD.value.set(p.dark); U.uMossY.value.set(p.yel); U.uGravT.value.set(p.grav);
    tuftColors(p); if (leafI) leafI.visible = s === "autumn"; }
  function dispose() { geo.dispose(); gm.dispose(); pebG.dispose(); pebM.dispose(); pebI.dispose?.(); tuftG.dispose(); tuftM.dispose(); tuftI.dispose?.(); if (leafI) { leafI.geometry.dispose(); leafM.dispose(); leafI.dispose?.(); } }
  const tris = idx.length / 3 + pebs.length * 35 + tufts.length * (tuftG.index.count / 3) + (leafI ? leafI.count * 2 : 0);
  const stats = { texMs: +texMs.toFixed(1), buildMs: +(performance.now() - T0 - texMs).toFixed(1), tris, groundTris: idx.length / 3, pebbles: pebs.length, tufts: tufts.length, leaves: leafI ? leafI.count : 0, drawCalls: 3 + (leafI ? 1 : 0) };
  return { group, dispose, heightAt: (x, z) => heightAt(x, z), info, setSeason, materials: { ground: gm, pebble: pebM, tuft: tuftM, leaf: leafM }, uniforms: U, stats };
}
export default makeGround;
