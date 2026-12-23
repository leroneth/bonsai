/* bonsai.js — yordamsal bonsai (saksı + toprak + ağaç), bahçe ve tezgâh için.
   makeBonsai(tree, sp, season, phase, opts) → THREE.Group (saksı tabanı y=0, ortalı, önü +Z).
   Kullanıcının üç ağacı (trident, pyracantha, juniper) fotoğraflarına göre özel "reçete" ile çıkar;
   öteki türler grup/tür profiline göre genel üreticiyle. Bütün dokular kodla çizilir ve önbelleğe alınır.
   Birimler metre, Y yukarı. */
import * as THREE from "./three.min.js";

/* ---------- küçük yardımcılar ---------- */
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function rngOf(seed) { let a = typeof seed === "string" ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 1779033703) : seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0; for (let k = 0; k < 8; k++) { const dx = k & 1, dy = k >> 1 & 1, dz = k >> 2 & 1; r += hash3(xi + dx, yi + dy, zi + dz) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w); }
  return r;
}
const fbm3 = (x, y, z, o = 3) => { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); n += a; f *= 2.07; a *= .5; } return s / n; };
const rndIn = (r, v = new THREE.Vector3()) => { let x, y, z; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1); return v.set(x, y, z); };
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }; // sRGB 0..1 (tuval için)

/* döşenebilir kafes gürültüsü (doku çizimi için hızlı): 0..1 */
function tileNoise(w, h, cx, cy, oct, seed) {
  const out = new Float32Array(w * h), r = rngOf(seed); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const L = new Float32Array(cx * cy); for (let i = 0; i < L.length; i++) L[i] = r();
    for (let y = 0; y < h; y++) { const fy = y / h * cy, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), ya = (y0 % cy) * cx, yb = ((y0 + 1) % cy) * cx;
      for (let x = 0; x < w; x++) { const fx = x / w * cx, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), xa = x0 % cx, xb = (x0 + 1) % cx;
        const a = L[ya + xa] + (L[ya + xb] - L[ya + xa]) * sx, b = L[yb + xa] + (L[yb + xb] - L[yb + xa]) * sx; out[y * w + x] += (a + (b - a) * sy) * amp; } }
    tot += amp; amp *= .5; cx *= 2; cy *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function mkCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function texFromCanvas(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* alfa kenarları koyu hale yapmasın: saydam piksellerin rengini hücre ortalamasıyla doldurup DataTexture olarak yükle */
function texFromAlphaCanvas(c, cells = 2) {
  const w = c.width, h = c.height, src = c.getContext("2d").getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4), cw = w / cells, ch = h / cells;
  const avg = []; for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) { let r = 0, g = 0, b = 0, n = 0;
    for (let y = cy * ch; y < (cy + 1) * ch; y += 2) for (let x = cx * cw; x < (cx + 1) * cw; x += 2) { const i = (y * w + x) * 4; if (src[i + 3] > 128) { r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; } }
    avg.push(n ? [r / n, g / n, b / n] : [128, 128, 128]); }
  for (let y = 0; y < h; y++) { const yy = h - 1 - y; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = (yy * w + x) * 4, a = src[i + 3];
    if (a > 8) { out[o] = src[i]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + 2]; out[o + 3] = a; }
    else { const m = avg[Math.floor(y / ch) * cells + Math.floor(x / cw)]; out[o] = m[0]; out[o + 1] = m[1]; out[o + 2] = m[2]; out[o + 3] = 0; } } }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* ---------- gölgelendirici kancası: kar/ıslaklık için baş ajan bütün bonsai malzemelerine kod ekleyebilir ---------- */
let shaderHook = null, hookKey = "";
export function setBonsaiShaderHook(fn, key = "h") { shaderHook = fn; hookKey = fn ? key : ""; }
function hooked(mat, kind, patch) {
  mat.onBeforeCompile = (sh, rd) => { if (patch) patch(sh); if (shaderHook) shaderHook(sh, kind, mat, rd); };
  mat.customProgramCacheKey = () => "bonsai-" + kind + "-" + hookKey;
  mat.userData.bonsaiKind = kind; return mat;
}
/* yaprak kartı yaması: örnek başına atlas hücresi (aUv) ve öbek normali (aN): yastıklar yumuşak, hacimli ışık alsın */
function foliagePatch(weight) {
  return sh => {
    sh.uniforms.uNW = { value: weight };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aN;\nattribute vec2 aUv;\nuniform float uNW;")
      .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\ntransformedNormal = normalize( mix( normalize( transformedNormal ), normalize( normalMatrix * aN ), uNW ) );")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * 0.5 + aUv;\n#endif");
    if (THREE.ShaderChunk.normal_fragment_begin.includes("normal *= faceDirection;"))
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""));
  };
}
function depthPatch(sh) {
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aUv;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * 0.5 + aUv;\n#endif");
}

/* ---------- doku önbelleği ---------- */
const CACHE = new Map();
const cached = (k, f) => { if (!CACHE.has(k)) { const v = f(); if (v && v.userData) v.userData.shared = true; if (v && v.map && v.map.userData) v.map.userData.shared = true; CACHE.set(k, v); } return CACHE.get(k); };
export function disposeBonsaiCache() { for (const v of CACHE.values()) { if (v && v.dispose) v.dispose(); if (v && v.map) v.map.dispose(); } CACHE.clear(); }

/* kabuk dokuları: renk + kabartma (bump) */
const BARK = {
  trident: { a: "#7a7d6b", b: "#959683", c: "#68725d", d: "#55564a" },  // soluk gri-yeşil, benekli, pürüzsüz
  juniper: { a: "#6a5040", b: "#aaa49a", c: "#8c8277", d: "#4a362c" },  // pul pul, gri şeritler, kızıl kahve aralar
  pyra: { a: "#9c7c5e", b: "#b2a493", c: "#86684e", d: "#d6bf9e" },     // açık kahve, ince, kovucuklu
  pine: { a: "#6f4a3a", b: "#8d5f45", c: "#5a5048", d: "#2e221d" },     // plakalı, kızıl kahve
  smooth: { a: "#86837a", b: "#a19e93", c: "#74726a", d: "#5c5a53" },   // kayın/gürgen: düz gri
  rough: { a: "#6e5f52", b: "#8a7b6c", c: "#5a4d42", d: "#3c322b" },    // genel yaprak döken: çatlaklı
  ficus: { a: "#948f86", b: "#aba69b", c: "#7e7a72", d: "#67645d" },
};
function barkTex(kind) {
  return cached("bark-" + kind, () => {
    const S = 256, c = mkCanvas(S, S), g = c.getContext("2d"), img = g.createImageData(S, S), P = BARK[kind] || BARK.rough;
    const A = hexRGB(P.a), B = hexRGB(P.b), C = hexRGB(P.c), D = hexRGB(P.d), bump = new Uint8ClampedArray(S * S);
    const n1 = tileNoise(S, S, 4, 4, 4, 11), n2 = tileNoise(S, S, 16, 16, 3, 12);
    let strip = null, cell = null;
    if (kind === "juniper" || kind === "rough") strip = tileNoise(S, S, kind === "juniper" ? 22 : 14, 2, 3, 13);
    if (kind === "pine") { // Voronoi plakalar
      const r = rngOf(7), pts = []; for (let i = 0; i < 26; i++) pts.push([r() * S, r() * S]);
      cell = new Float32Array(S * S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let d1 = 1e9, d2 = 1e9;
        for (const [px, py] of pts) for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const dx = (x - px - ox * S) * 1.0, dy = (y - py - oy * S) * .55, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        cell[y * S + x] = Math.sqrt(d2) - Math.sqrt(d1); }
    }
    for (let i = 0; i < S * S; i++) {
      const a = n1[i], b = n2[i]; let col, h;
      if (kind === "trident" || kind === "smooth" || kind === "ficus") {
        const m = sstep(.3, .75, a + (b - .5) * .3) * .8, gm = sstep(.55, .8, b) * .28;
        col = A.map((v, k) => lerp(lerp(v, B[k], m), C[k], gm)); h = .5 + (a - .5) * .6 + (b - .5) * .3;
      } else if (kind === "juniper") {
        const s = strip[i] + (b - .5) * .35, f = sstep(.36, .46, s), e = sstep(.32, .38, s) - f;
        col = A.map((v, k) => lerp(lerp(v, D[k], Math.max(0, e) * 1.2), lerp(C[k], B[k], a), f)); h = .25 + f * .6 + (b - .5) * .15;
      } else if (kind === "pine") {
        const cr = sstep(2, 9, cell[i]); col = D.map((v, k) => lerp(v, lerp(A[k], lerp(B[k], C[k], sstep(.5, .8, b)), a), cr)); h = cr * .8 + b * .2;
      } else if (kind === "rough") {
        const s = strip[i] + (b - .5) * .3, f = sstep(.3, .4, s); col = D.map((v, k) => lerp(v, lerp(A[k], B[k], a), f)); h = f * .7 + a * .3;
      } else { // pyra
        const m = sstep(.45, .75, a); col = A.map((v, k) => lerp(v, B[k], m * .6)); h = .5 + (a - .5) * .4;
      }
      const o = i * 4; img.data[o] = col[0] * 255; img.data[o + 1] = col[1] * 255; img.data[o + 2] = col[2] * 255; img.data[o + 3] = 255; bump[i] = clamp(h, 0, 1) * 255;
    }
    g.putImageData(img, 0, 0);
    // kovucuklar (lentisel) ve ince ayrıntılar
    const r = rngOf(kind.length * 31);
    if (kind === "trident" || kind === "pyra" || kind === "smooth") for (let i = 0; i < (kind === "pyra" ? 160 : 90); i++) {
      g.fillStyle = kind === "pyra" ? "rgba(214,192,160,.55)" : "rgba(92,90,76,.35)"; g.beginPath(); g.ellipse(r() * S, r() * S, 1.5 + r() * 3, .6 + r() * .7, 0, 0, TAU); g.fill(); }
    const bc = mkCanvas(S, S), bg = bc.getContext("2d"), bi = bg.createImageData(S, S); for (let i = 0; i < S * S; i++) { bi.data[i * 4] = bi.data[i * 4 + 1] = bi.data[i * 4 + 2] = bump[i]; bi.data[i * 4 + 3] = 255; } bg.putImageData(bi, 0, 0);
    return { map: texFromCanvas(c), bump: texFromCanvas(bc, { srgb: false }), dispose() { this.map.dispose(); this.bump.dispose(); } };
  });
}

/* ---------- yaprak atlasları: 512 px, 2×2 hücre; her hücrede bir sürgün/öbek, tabanı hücrenin alt ortasında ---------- */
function leafShape(g, kind, L, W) { // taban (0,0), uç (0,-L)
  g.beginPath(); g.moveTo(0, 0);
  if (kind === "trident") {
    g.quadraticCurveTo(-W * .32, -L * .12, -W * .44, -L * .4); g.quadraticCurveTo(-W * .5, -L * .58, -W * .52, -L * .66);
    g.quadraticCurveTo(-W * .3, -L * .6, -W * .14, -L * .56); g.quadraticCurveTo(-W * .14, -L * .8, 0, -L);
    g.quadraticCurveTo(W * .14, -L * .8, W * .14, -L * .56); g.quadraticCurveTo(W * .3, -L * .6, W * .52, -L * .66);
    g.quadraticCurveTo(W * .5, -L * .58, W * .44, -L * .4); g.quadraticCurveTo(W * .32, -L * .12, 0, 0);
  } else if (kind === "palm") {
    const n = 7; for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * 2.7, a2 = ((k + .5) / (n - 1) - .5) * 2.7, rl = L * (1 - Math.abs(k - 3) * .1);
      g.quadraticCurveTo(Math.sin(a - .12) * rl * .7, -Math.cos(a - .12) * rl * .7 - L * .05, Math.sin(a) * rl, -Math.cos(a) * rl - L * .05);
      if (k < n - 1) g.quadraticCurveTo(Math.sin(a + .12) * rl * .7, -Math.cos(a + .12) * rl * .7 - L * .05, Math.sin(a2) * L * .28, -Math.cos(a2) * L * .28 - L * .05); }
    g.closePath();
  } else if (kind === "lance") {
    g.bezierCurveTo(W * .55, -L * .12, W * .5, -L * .7, 0, -L); g.bezierCurveTo(-W * .5, -L * .7, -W * .55, -L * .12, 0, 0);
  } else { // oval/broad/small/tro
    g.bezierCurveTo(W * .62, -L * .18, W * .55, -L * .78, 0, -L); g.bezierCurveTo(-W * .55, -L * .78, -W * .62, -L * .18, 0, 0);
  }
  g.fill();
}
function grey(v, a = 1) { v = clamp(v | 0, 0, 255); return `rgba(${v},${v},${v},${a})`; }
function drawLeaf(g, kind, x, y, ang, L, W, tone, r) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const gr = g.createLinearGradient(0, 0, 0, -L); gr.addColorStop(0, grey(tone * .82)); gr.addColorStop(.6, grey(tone)); gr.addColorStop(1, grey(tone * 1.04));
  g.fillStyle = gr; leafShape(g, kind, L, W);
  // damarlar
  g.strokeStyle = grey(tone * .72, .7); g.lineWidth = Math.max(1, L * .018); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L * .95);
  if (kind === "trident") { g.moveTo(0, -L * .05); g.lineTo(-W * .46, -L * .62); g.moveTo(0, -L * .05); g.lineTo(W * .46, -L * .62); }
  if (kind === "palm") for (const a of [-1.1, -.6, .6, 1.1]) { g.moveTo(0, -L * .05); g.lineTo(Math.sin(a) * L * .85, -Math.cos(a) * L * .85); }
  g.stroke();
  if (kind === "tro" || kind === "oval") { g.strokeStyle = grey(tone * .8, .35); g.lineWidth = 1; for (let k = 1; k < 6; k++) { const yy = -L * k / 6.5; g.beginPath(); g.moveTo(0, yy); g.lineTo(W * .32, yy - L * .1); g.moveTo(0, yy); g.lineTo(-W * .32, yy - L * .1); g.stroke(); } }
  g.restore();
}
function drawCell(g, kind, vi, r) {
  const cx = 128, by = 250;
  if (kind === "trident" || kind === "palm") {
    const n = 3 + (vi % 2) + (kind === "palm" ? 0 : 1), twig = 30 + r() * 20, tx = cx + (r() - .5) * 20, ty = by - twig;
    g.strokeStyle = grey(110); g.lineWidth = 4; g.beginPath(); g.moveTo(cx, by); g.lineTo(tx, ty); g.stroke();
    const leaves = []; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.3 + (r() - .5) * .3, pet = 22 + r() * 26; leaves.push([a, pet]); }
    leaves.sort((p, q) => Math.abs(q[0]) - Math.abs(p[0]));
    for (const [a, pet] of leaves) { const px = tx + Math.sin(a) * pet, py = ty - Math.cos(a) * pet;
      g.strokeStyle = grey(140); g.lineWidth = 2; g.beginPath(); g.moveTo(tx, ty); g.lineTo(px, py); g.stroke();
      const L = (kind === "palm" ? 100 : 98) * (.8 + r() * .3); drawLeaf(g, kind, px, py, a * .9, Math.min(L, 150 - Math.abs(Math.sin(a)) * 20), L * (kind === "palm" ? 1.05 : .96), 200 + r() * 50, r); }
  } else if (kind === "lance") { // ateş dikeni: kısa sürgün, 4–5 dar uzun yaprak (tek tek seçilsin)
    const bend = (r() - .5) * 40, pts = t => [cx + bend * t * t, by - t * 150];
    g.strokeStyle = grey(115); g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx, by); for (let t = .05; t <= 1; t += .05) g.lineTo(...pts(t)); g.stroke();
    const n = 3 + (vi % 2); for (let i = 0; i < n; i++) { const t = .3 + .7 * i / n, [x, y] = pts(t), side = i % 2 ? 1 : -1, L = 105 + r() * 30;
      drawLeaf(g, "lance", x, y, side * (.5 + r() * .35), L, L * .24, 190 + r() * 60, r); }
    const [x, y] = pts(1); for (const a of [-.22, .2]) drawLeaf(g, "lance", x, y + 4, a + (r() - .5) * .15, 95 + r() * 15, 23, 215 + r() * 35, r);
  } else if (kind === "scale") { // ardıç pulu: dallanan eğrelti benzeri sprey, uçları açık
    const seg = (x, y, a, len, depth, tone) => {
      let px = x, py = y; const n = Math.max(3, len / 7 | 0);
      for (let i = 0; i < n; i++) { const t = i / n, s = lerp(8.5, 4.2, t) * (depth ? 1 : .9), tt = Math.min(240, tone + t * 60);
        g.fillStyle = t > .7 ? `rgb(${tt},${tt},${Math.max(0, tt - 38)})` : grey(tt);
        g.beginPath(); g.ellipse(px, py, s * .62, s, a, 0, TAU); g.fill();
        if (depth > 0 && i > 0 && i % 2 === 0 && i < n - 1) { const side = (i / 2) % 2 ? 1 : -1; seg(px, py, a + side * (.8 + r() * .3), len * (.55 - t * .35), depth - 1, tone + 8); }
        px += Math.sin(a) * 6.2; py -= Math.cos(a) * 6.2; a += (r() - .5) * .08; }
    };
    seg(cx, by, (r() - .5) * .2, 215, 2, 125 + r() * 20);
  } else if (kind === "needle") { // çam: uçta püskül
    const n = 70; g.lineCap = "round";
    for (let i = 0; i < n; i++) { const a = (r() - .5) * 1.5, L = (150 + r() * 70) * (1 - Math.abs(a) * .25), w = 2 + r(), tone = 150 + r() * 95;
      g.strokeStyle = grey(tone); g.lineWidth = w; g.beginPath(); g.moveTo(cx + (r() - .5) * 8, by - 18 - r() * 30); g.quadraticCurveTo(cx + Math.sin(a) * L * .5, by - 20 - Math.cos(a) * L * .5, cx + Math.sin(a * 1.15) * L, by - 20 - Math.cos(a * 1.15) * L); g.stroke(); }
    g.fillStyle = grey(120); g.beginPath(); g.ellipse(cx, by - 20, 7, 22, 0, 0, TAU); g.fill();
  } else { // broad/small/tro: dal üstünde almaşık yapraklar
    const small = kind === "small", n = small ? 13 : kind === "tro" ? 4 : 6, bend = (r() - .5) * 40, pts = t => [cx + bend * t * t, by - t * (small ? 210 : 160)];
    g.strokeStyle = grey(110); g.lineWidth = small ? 2.5 : 3.5; g.beginPath(); g.moveTo(cx, by); for (let t = .05; t <= 1; t += .05) g.lineTo(...pts(t)); g.stroke();
    for (let i = 0; i < n; i++) { const t = .15 + .85 * i / (n - 1), [x, y] = pts(t), side = i % 2 ? 1 : -1, L = small ? 34 + r() * 14 : kind === "tro" ? 105 + r() * 20 : 80 + r() * 18;
      drawLeaf(g, kind === "tro" ? "tro" : "oval", x, y, side * (i === n - 1 ? .1 : .7 + r() * .4), L, L * (small ? .62 : kind === "tro" ? .5 : .55), 190 + r() * 60, r); }
  }
}
function leafAtlas(kind) {
  return cached("leaf-" + kind, () => {
    const c = mkCanvas(512, 512), g = c.getContext("2d"), r = rngOf("atlas" + kind);
    for (let v = 0; v < 4; v++) { g.save(); g.translate((v % 2) * 256, (v >> 1) * 256); g.beginPath(); g.rect(4, 4, 248, 248); g.clip(); drawCell(g, kind, v, r); g.restore(); }
    return texFromAlphaCanvas(c);
  });
}
/* çiçek atlası: 0 küme (ateş dikeni, alıç), 1 tek tek çiçek (erik, elma), 2 açelya, 3 salkım (morsalkım) */
function flowerAtlas() {
  return cached("flowers", () => {
    const c = mkCanvas(512, 512), g = c.getContext("2d"), r = rngOf(77);
    const fl = (x, y, R, tone, petals = 5, cen = true) => { g.fillStyle = grey(tone); for (let k = 0; k < petals; k++) { const a = k / petals * TAU + r(); g.beginPath(); g.ellipse(x + Math.cos(a) * R * .5, y + Math.sin(a) * R * .5, R * .5, R * .36, a, 0, TAU); g.fill(); }
      if (cen) { g.fillStyle = "rgb(236,206,90)"; g.beginPath(); g.arc(x, y, R * .22, 0, TAU); g.fill(); } };
    const cell = (v, f) => { g.save(); g.translate((v % 2) * 256, (v >> 1) * 256); g.beginPath(); g.rect(4, 4, 248, 248); g.clip(); f(); g.restore(); };
    cell(0, () => { g.strokeStyle = grey(150); g.lineWidth = 2.5; for (let i = 0; i < 14; i++) { const a = (r() - .5) * 1.4, d = 70 + r() * 90; g.beginPath(); g.moveTo(128, 245); g.lineTo(128 + Math.sin(a) * d * .8, 240 - Math.cos(a) * d * .8); g.stroke(); }
      const fs = []; for (let i = 0; i < 46; i++) { const a = (r() - .5) * 1.5, d = 80 + r() * 105; fs.push([128 + Math.sin(a) * d * .82, 238 - Math.cos(a) * d * .8 - Math.cos(a) * 10, 18 + r() * 7]); }
      fs.sort((p, q) => q[1] - p[1]); for (const [x, y, R] of fs) { g.fillStyle = grey(150, .5); g.beginPath(); g.arc(x + 1.5, y + 2, R * .8, 0, TAU); g.fill(); fl(x, y, R, 228 + r() * 27); } });
    cell(1, () => { g.strokeStyle = grey(120); g.lineWidth = 4; g.beginPath(); g.moveTo(128, 250); g.lineTo(120, 20); g.stroke(); for (let i = 0; i < 7; i++) fl(124 + (r() - .5) * 60, 220 - i * 30, 26 + r() * 8, 225 + r() * 30); });
    cell(2, () => { for (let i = 0; i < 3; i++) { const x = 128 + (i - 1) * 62, y = 120 + (i % 2) * 40; fl(x, y, 62, 230 + r() * 25, 5, false); g.fillStyle = grey(190, .6); g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill(); } });
    cell(3, () => { for (let i = 0; i < 30; i++) { const t = i / 30, x = 128 + (r() - .5) * 70 * (1 - t), y = 240 - t * 220; fl(x, y, 18 * (1 - t * .5), 200 + r() * 50, 4, false); } });
    return texFromAlphaCanvas(c);
  });
}
function berryTex() {
  return cached("berry", () => { const c = mkCanvas(64, 32), g = c.getContext("2d"), img = g.createImageData(64, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) { const lobe = .5 + .5 * Math.cos(x / 64 * TAU * 5), v = y / 32, star = v < .1 + .1 * lobe * lobe, ring = v < .23;
      const k = star ? .18 : ring ? .8 : 1 - (v - .5) * .2, o = (y * 64 + x) * 4; img.data[o] = 255 * k; img.data[o + 1] = 255 * k * (star ? .8 : 1); img.data[o + 2] = 255 * k * (star ? .7 : 1); img.data[o + 3] = 255; }
    g.putImageData(img, 0, 0); return texFromCanvas(c); });
}

/* ---------- toprak üstü: yosun kubbesi, yosunlu toprak, perlitli toprak, akadama ---------- */
function soilTex(kind, season) {
  return cached("soil-" + kind + "-" + (season === "winter" ? "w" : season === "autumn" ? "a" : "s"), () => {
    const S = 256, c = mkCanvas(S, S), g = c.getContext("2d"), r = rngOf(kind), img = g.createImageData(S, S), n1 = tileNoise(S, S, 5, 5, 4, 3), n2 = tileNoise(S, S, 40, 40, 2, 4);
    const winter = season === "winter", autumn = season === "autumn";
    const moss = winter ? ["#46591c", "#556824", "#384a17", "#6f7c36", "#62702c"] : autumn ? ["#405818", "#506a20", "#324714", "#6e7f30", "#808a3c"] : ["#33501a", "#405e1c", "#283f13", "#557224", "#6f8432"];
    const soil = ["#3a2d23", "#4a3a2d", "#2e241c", "#5a4635"];
    for (let i = 0; i < S * S; i++) { const o = i * 4, a = n1[i], b = n2[i];
      let col; if (kind === "moss") col = hexRGB(moss[0]).map((v, k) => v * (.75 + a * .5 + (b - .5) * .3));
      else if (kind === "aka") col = [.42, .3, .2].map(v => v * (.8 + a * .3 + (b - .5) * .4));
      else col = hexRGB(soil[0]).map(v => v * (.8 + a * .4 + (b - .5) * .5));
      img.data[o] = col[0] * 255; img.data[o + 1] = col[1] * 255; img.data[o + 2] = col[2] * 255; img.data[o + 3] = 255; }
    g.putImageData(img, 0, 0);
    const dots = (n, cols, s0, s1, mask) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S; if (mask && !mask(x, y)) continue; const s = s0 + r() * (s1 - s0);
      g.fillStyle = cols[r() * cols.length | 0]; g.beginPath(); g.ellipse(x, y, s, s * (.6 + r() * .4), r() * 3, 0, TAU); g.fill();
      if (x < s1 * 2 || y < s1 * 2) { g.beginPath(); g.ellipse(x + S, y + S, s, s * .8, 0, 0, TAU); g.fill(); } } };
    if (kind === "moss") { dots(7000, moss, .7, 1.8); dots(700, [winter ? "#a39a58" : "#a6b456", "#b4bc60"], .5, 1.1); dots(1400, ["rgba(16,26,6,.65)"], .7, 1.5); }
    else if (kind === "soilmoss") { dots(4000, soil.concat(["#6b5644"]), .8, 2.2); const mm = (x, y) => n1[(y | 0) * S + (x | 0)] > .48; dots(9000, moss, .7, 1.8, mm); dots(600, ["#a6b257"], .5, 1.1, mm); }
    else if (kind === "aka") { dots(5000, ["#8a5a3a", "#9c6a44", "#6e4a30", "#b07a50"], 1.2, 2.6); dots(1200, ["#5f7a2a", "#4a6620"], .6, 1.4, (x, y) => n1[(y | 0) * S + (x | 0)] > .55); }
    else { dots(5000, soil.concat(["#6b5644", "#7a6450"]), .8, 2.4); dots(400, ["#d8d2c4", "#bdb5a5"], .6, 1.3); dots(300, ["rgba(60,40,25,.8)"], .4, .8); }
    const t = texFromCanvas(c); return t;
  });
}

/* ---------- saksı bitişleri ---------- */
const FIN = {
  glazeRed: { base: "#6e3428", glaze: true, rough: .3, lime: 1, blot: 0, rim: "#a8765a" },       // trident: kızıl kahve sırlı, ağzında kireç halkası
  darkClay: { base: "#48413b", glaze: false, rough: .93, lime: .2, blot: .12 },                 // ateş dikeni: koyu kahve-siyah sırsız
  terracotta: { base: "#9c6748", glaze: false, rough: .9, lime: .6, blot: .5 },                // ardıç: aşınmış pişmiş toprak, kireç lekeleri
  brown: { base: "#6a4b3a", glaze: false, rough: .88, lime: .25, blot: .15 }, grey: { base: "#55575a", glaze: false, rough: .85, lime: .2, blot: .1 },
  blue: { base: "#34536e", glaze: true, rough: .32, lime: .3, blot: 0, rim: "#6a5a4a" }, cream: { base: "#d9d2c0", glaze: true, rough: .38, lime: 0, blot: 0, rim: "#b8a48a" },
  green: { base: "#5c7a4c", glaze: true, rough: .32, lime: .3, blot: 0, rim: "#6f5a44" }, clay: { base: "#a65a3c", glaze: false, rough: .88, lime: .4, blot: .3 },
  slate: { base: "#5d7a86", glaze: true, rough: .34, lime: .3, blot: 0, rim: "#6e6152" }, umber: { base: "#7b5a46", glaze: false, rough: .88, lime: .3, blot: .2 },
};
function potMat(fk) {
  return cached("pot-" + fk, () => {
    const F = FIN[fk] || FIN.brown, W = 512, H = 256, c = mkCanvas(W, H), g = c.getContext("2d"), img = g.createImageData(W, H);
    const rc = F.glaze ? mkCanvas(W, H) : null, rimg = rc ? rc.getContext("2d").createImageData(W, H) : null;
    const n1 = tileNoise(W, H, 6, 3, 4, 21), n2 = tileNoise(W, H, 48, 24, 2, 22), n3 = tileNoise(W, H, 10, 5, 3, 23), base = hexRGB(F.base), rim = hexRGB(F.rim || F.base), lime = [.86, .85, .8];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, v = 1 - y / H, a = n1[i], b = n2[i];
      let col = base.map(c0 => c0 * (1 + (a - .5) * (F.glaze ? .35 : .45) + (b - .5) * (F.glaze ? .08 : .22)));
      if (F.glaze) { col = col.map(c0 => c0 * lerp(.88, 1, sstep(0, .35, v))); const br = sstep(.9, .97, v + (b - .5) * .03); col = col.map((c0, k) => lerp(c0, rim[k], br * .7)); }
      else col = col.map(c0 => c0 * (1 - sstep(.6, .9, n3[i]) * .12 * (1 - v)));
      let lm = sstep(.84, .95, v + (b - .5) * .08 + (a - .5) * .1) * F.lime;
      lm = Math.max(lm, sstep(.66, .74, n3[i] + (b - .5) * .1) * F.blot * (.4 + v * .6));
      col = col.map((c0, k) => lerp(c0, lime[k] * (.9 + b * .15), lm * .85));
      const o = i * 4; img.data[o] = col[0] * 255; img.data[o + 1] = col[1] * 255; img.data[o + 2] = col[2] * 255; img.data[o + 3] = 255;
      if (rimg) { const rr = lerp(F.rough + (b - .5) * .1, .95, lm); rimg.data[o] = rimg.data[o + 1] = rimg.data[o + 2] = rr * 255; rimg.data[o + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
    if (!F.glaze) { const r = rngOf(fk); for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? "rgba(0,0,0,.18)" : "rgba(255,240,220,.12)"; g.beginPath(); g.arc(r() * W, r() * H, .5 + r() * 1.2, 0, TAU); g.fill(); } }
    const map = texFromCanvas(c); map.wrapT = THREE.ClampToEdgeWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: F.glaze ? 1 : F.rough, metalness: 0 });
    if (rc) { rc.getContext("2d").putImageData(rimg, 0, 0); m.roughnessMap = texFromCanvas(rc, { srgb: false }); m.roughnessMap.wrapT = THREE.ClampToEdgeWrapping; }
    return hooked(m, "pot");
  });
}

/* ---------- malzemeler (önbellekli) ---------- */
function woodMat(kind) { return cached("wood-" + kind, () => { const t = barkTex(kind); return hooked(new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 2.2, vertexColors: true, roughness: .92 }), "bark"); }); }
function leafMat(kind, gloss) {
  return cached("leafm-" + kind, () => {
    const map = leafAtlas(kind), m = new THREE.MeshStandardMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: gloss ? .55 : .8, metalness: 0 });
    hooked(m, "leaf", foliagePatch(kind === "scale" || kind === "needle" ? .62 : .5));
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42 }); d.onBeforeCompile = depthPatch; d.customProgramCacheKey = () => "bonsai-leafdepth";
    m.userData.depth = d; return m;
  });
}
function flowerMat() { return cached("flowerm", () => { const map = flowerAtlas(), m = hooked(new THREE.MeshStandardMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: .7 }), "flower", foliagePatch(.75));
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42 }); d.onBeforeCompile = depthPatch; d.customProgramCacheKey = () => "bonsai-leafdepth"; m.userData.depth = d; return m; }); }
const blobMat = () => cached("blobm", () => hooked(new THREE.MeshStandardMaterial({ roughness: .95 }), "leafblob"));
const berryMat = () => cached("berrym", () => hooked(new THREE.MeshStandardMaterial({ map: berryTex(), roughness: .3, metalness: 0 }), "berry"));
const bitsMat = () => cached("bitsm", () => hooked(new THREE.MeshStandardMaterial({ roughness: .85 }), "stone"));
function soilMat(kind, season) { return cached("soilm-" + kind + season, () => { const t = soilTex(kind, season); return hooked(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: kind === "moss" ? 3 : 1.5, roughness: 1 }), "soil"); }); }

/* paylaşılan geometriler */
const CARD = () => cached("card", () => { const g = new THREE.PlaneGeometry(1, 1, 1, 2); g.translate(0, .5, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -.16 * y * y + .05 * y); } g.computeVertexNormals(); return g; });
const BLOB = () => cached("blob", () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 + (fbm3(x * 2.3 + 5, y * 2.3, z * 2.3, 2) - .5) * .45; p.setXYZ(i, x * d, (y < 0 ? y * .55 : y) * d, z * d); }
  g.computeVertexNormals(); return g; });
const BERRY = () => cached("berryg", () => new THREE.SphereGeometry(1, 6, 4));
const BUDG = () => cached("budg", () => { const g = new THREE.ConeGeometry(1, 1, 5, 1, true); g.translate(0, .5, 0); return g; });
const PEBBLE = () => cached("pebble", () => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 + (fbm3(x * 1.7, y * 1.7 + 3, z * 1.7, 2) - .5) * .5; p.setXYZ(i, x * d, y * d * .75, z * d); } g.computeVertexNormals(); return g; });

/* ---------- gövde/dal: paralel taşımalı konik tüp, köşe renkleri, ızgara normalleri ---------- */
class Wood {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; this.nv = 0; }
  tube(pts, radFn, radial, colFn, texW = .07) {
    const n = pts.length, T = [], Nn = [], B = [], L = [0];
    for (let i = 0; i < n; i++) { T.push(V().subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize()); if (i) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); }
    const nrm = V().crossVectors(T[0], Math.abs(T[0].y) < .9 ? UP : V(1, 0, 0)).normalize(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { if (i) { q.setFromUnitVectors(T[i - 1], T[i]); nrm.applyQuaternion(q); nrm.addScaledVector(T[i], -nrm.dot(T[i])).normalize(); } Nn.push(nrm.clone()); B.push(V().crossVectors(T[i], nrm)); }
    const base = this.nv, R = radial + 1, pos = new Float32Array(n * R * 3), rMid = radFn(.0, 0), uRep = Math.max(1, Math.round(TAU * rMid / texW));
    for (let i = 0; i < n; i++) { const t = L[n - 1] ? L[i] / L[n - 1] : 0, p = pts[i], col = colFn(t, radFn(t, 0), p);
      for (let j = 0; j <= radial; j++) { const a = (j % radial) / radial * TAU, ca = Math.cos(a), sa = Math.sin(a), r = radFn(t, a, p), o = (i * R + j) * 3;
        pos[o] = p.x + r * (ca * Nn[i].x + sa * B[i].x); pos[o + 1] = p.y + r * (ca * Nn[i].y + sa * B[i].y); pos[o + 2] = p.z + r * (ca * Nn[i].z + sa * B[i].z);
        this.U.push(j / radial * uRep, L[i] / texW); this.C.push(col[0], col[1], col[2]); } }
    const g = (i, j) => { i = clamp(i, 0, n - 1); j = ((j % radial) + radial) % radial; const o = (i * R + j) * 3; return [pos[o], pos[o + 1], pos[o + 2]]; };
    for (let i = 0; i < n; i++) for (let j = 0; j <= radial; j++) {
      const a = g(i, j + 1), b = g(i, j - 1), c = g(i + 1, j), d = g(i - 1, j), dj = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], di = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let nx = dj[1] * di[2] - dj[2] * di[1], ny = dj[2] * di[0] - dj[0] * di[2], nz = dj[0] * di[1] - dj[1] * di[0], l = Math.hypot(nx, ny, nz);
      if (l < 1e-12) { const aa = (j % radial) / radial * TAU; nx = Math.cos(aa) * Nn[i].x + Math.sin(aa) * B[i].x; ny = Math.cos(aa) * Nn[i].y + Math.sin(aa) * B[i].y; nz = Math.cos(aa) * Nn[i].z + Math.sin(aa) * B[i].z; l = 1; }
      this.N.push(nx / l, ny / l, nz / l); const o = (i * R + j) * 3; this.P.push(pos[o], pos[o + 1], pos[o + 2]); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) { const a = base + i * R + j, b = a + R; this.I.push(a, a + 1, b, a + 1, b + 1, b); }
    this.nv += n * R;
  }
  addGeo(geo, col) { const p = geo.attributes.position, nn = geo.attributes.normal, uv = geo.attributes.uv, base = this.nv;
    for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(nn.getX(i), nn.getY(i), nn.getZ(i)); this.U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); this.C.push(...col); }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.I.push(base + geo.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(base + i); this.nv += p.count; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.C, 3)); g.setIndex(this.nv > 65000 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); g.computeBoundingSphere(); return g; }
}

/* ---------- iskelet: uzuvlar (limb), yastıklar (pad), uçlar (tip) ---------- */
function limb(S, ctrl, r0, r1, level, o = {}) {
  const curve = new THREE.CatmullRomCurve3(ctrl, false, "centripetal"); curve.arcLengthDivisions = level === 0 ? 120 : level === 1 ? 40 : 16; const len = curve.getLength();
  const L = { curve, len, r0, r1, level, o, at: t => curve.getPointAt(clamp(t, 0, 1)), tan: t => curve.getTangentAt(clamp(t, 0, 1)) };
  L.r = o.prof ? t => { const P = o.prof; let k = 0; while (k < P.length - 2 && t > P[k + 1][0]) k++; const [t0, a] = P[k], [t1, b] = P[k + 1]; return r0 * lerp(a, b, sstep(0, 1, clamp((t - t0) / (t1 - t0), 0, 1))); }
    : t => lerp(r0, r1, Math.pow(t, o.tp ?? .8));
  S.limbs.push(L); return L;
}
const inPad = (p, pad, m = 1) => { const dx = (p.x - pad.c.x) / pad.rx, dy = (p.y - pad.c.y) / pad.ry, dz = (p.z - pad.c.z) / pad.rz, l = Math.hypot(dx, dy, dz);
  if (l > m) { const k = m / l; p.set(pad.c.x + dx * k * pad.rx, pad.c.y + dy * k * pad.ry, pad.c.z + dz * k * pad.rz); } return p; };
function mkPad(S, c, rx, ry, rz = rx) { const p = { c, rx, ry, rz, i: S.pads.length }; S.pads.push(p); return p; }
const dirOf = (az, el) => V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c - v.z * s, v.y, v.x * s + v.z * c); };

/* birincil dal: gövdeden çıkar, telle aşağı-dışa indirilmiş, ucu hafif kalkık; ucunda yaprak yastığı */
function primary(S, parent, t, az, el, len, cfg, r, o = {}) {
  const s = parent.at(t), d = dirOf(az, el), lat = V().crossVectors(d, UP).normalize().multiplyScalar((r() - .5) * len * .25), dr = o.droop ?? cfg.droop, ri = o.rise ?? cfg.rise;
  const p1 = s.clone().addScaledVector(d, len * .3).addScaledVector(UP, -len * dr * .6), p2 = s.clone().addScaledVector(d, len * .66).addScaledVector(UP, -len * dr).add(lat),
    tip = s.clone().addScaledVector(d, len).addScaledVector(UP, len * ri - len * dr * .5).addScaledVector(lat, .5);
  const r0 = Math.min(parent.r(t) * (o.ratio ?? .62), o.r0 ?? 1), L = limb(S, [s, p1, p2, tip], r0, r0 * .28, 1, { tp: .7 });
  const pw = o.padW ?? cfg.padW, pad = o.noPad ? null : mkPad(S, tip.clone().addScaledVector(UP, len * (o.padUp ?? cfg.padUp)), Math.max(len * pw, cfg.padMin), Math.max(len * pw, cfg.padMin) * (o.padH ?? cfg.padH));
  if (pad) ramify(S, L, pad, cfg, r, o);
  return L;
}
/* dallanma: ikincil dallar yastığın içinde iki yana, üçüncüller uçlarda kısa ve yukarı; kışın çıplakken ince sürgünler */
function ramify(S, P, pad, cfg, r, o = {}) {
  const n2 = clamp(Math.round(P.len * (o.dens ?? 1) / cfg.sec), 1, cfg.maxSec ?? 6), side0 = r() < .5 ? 1 : -1;
  const tipAdd = (p, d, L, lvl) => S.tips.push({ p, d, pad, L, lvl });
  tipAdd(P.at(1), P.tan(1), P, 1);
  for (let k = 0; k < n2; k++) {
    const t = lerp(cfg.secT ?? .32, .92, (k + .3 + r() * .4) / n2), s = P.at(t), tg = P.tan(t), side = k % 2 ? side0 : -side0;
    const hz = V(tg.x, 0, tg.z); if (hz.lengthSq() < 1e-6) hz.set(1, 0, 0); hz.normalize();
    const lat = V().crossVectors(hz, UP).multiplyScalar(side);
    let tgt;
    if (cfg.shoot) { // ateş dikeni: uzun, kemerli sürgünler, uçları sarkar
      const L2 = P.len * (.35 + r() * .35) * (cfg.shootLen ?? 1), d = hz.clone().multiplyScalar(.55).addScaledVector(lat, .8).addScaledVector(UP, .25 + r() * .3).normalize();
      tgt = s.clone().addScaledVector(d, L2).addScaledVector(UP, -L2 * (.15 + r() * .35));
    } else {
      tgt = pad.c.clone().addScaledVector(lat, pad.rx * (.45 + r() * .45)).addScaledVector(hz, pad.rx * ((t - .62) * 1.4 + (r() - .5) * .4)).addScaledVector(UP, pad.ry * (r() * .7 - .15));
      inPad(tgt, pad, .92);
    }
    const l2 = s.distanceTo(tgt); if (l2 < .006) continue;
    const mid = s.clone().lerp(tgt, .5).addScaledVector(UP, l2 * (cfg.shoot ? .18 : .06)).add(rndIn(r).multiplyScalar(l2 * .12));
    const rr = Math.max(P.r(t) * .6, .0007), L2 = limb(S, [s, mid, tgt], rr, rr * .3, 2, { tp: .75 });
    tipAdd(tgt, L2.tan(1), L2, 2);
    const n3 = cfg.n3 + (r() < .4 ? 1 : 0);
    for (let m = 0; m < n3; m++) {
      const t3 = lerp(.4, .95, n3 > 1 ? m / (n3 - 1) : .7), s3 = L2.at(t3), d2 = L2.tan(t3), sg = m % 2 ? 1 : -1;
      const d3 = rotY(d2, sg * (.55 + r() * .5)).addScaledVector(UP, .25 + r() * .3).normalize(), l3 = l2 * (cfg.l3 ?? .38) * (.7 + r() * .6);
      const tip = s3.clone().addScaledVector(d3, l3); if (!cfg.shoot) inPad(tip, pad, 1.02);
      const r3 = Math.max(rr * .4, .0005), L3 = limb(S, [s3, s3.clone().lerp(tip, .5).addScaledVector(UP, l3 * .06).add(rndIn(r).multiplyScalar(l3 * .1)), tip], r3, r3 * .3, 3, { tp: .7 });
      tipAdd(tip, L3.tan(1), L3, 3);
      if (cfg.fine) for (let f = 0; f < 2; f++) { // kış dokusu: ince ince çatallanan uç sürgünler ve sivri tomurcuklar
        const s4 = L3.at(.55 + f * .4), d4 = rotY(L3.tan(.9), (f ? 1 : -1) * (.5 + r() * .5)).addScaledVector(UP, .35).normalize(), l4 = l3 * (.35 + r() * .3), e4 = s4.clone().addScaledVector(d4, l4);
        limb(S, [s4, s4.clone().lerp(e4, .5).add(rndIn(r).multiplyScalar(l4 * .12)), e4], Math.max(r3 * .45, .00035), .00012, 4, { tp: .9 });
        tipAdd(e4, d4, null, 4);
      }
    }
  }
}

/* ---------- tür profilleri ---------- */
const PAL = {
  dec: { spring: ["#8fb84a", "#a3c75a", "#7aa83e", "#9cc052"], summer: ["#4f7c30", "#5d8a37", "#456f2a", "#58823a"], autumn: ["#c8402a", "#e06a2a", "#e8a030", "#b8302a", "#d88a2a"] },
  trident: { spring: ["#97bd4f", "#a9c95c", "#86b04a", "#b2cc63"], summer: ["#557f33", "#628c3a", "#4a7330", "#6a9440"], autumn: ["#c8452b", "#de6a2c", "#e89a33", "#b8352a", "#d97d2c", "#c9a032"] },
  jmaple: { spring: ["#a8c45a", "#b9cf6a", "#c46a4a", "#98b84e"], summer: ["#4f7e33", "#5b8a3a", "#476f2c"], autumn: ["#c22a22", "#d83a26", "#a91f1f", "#e0582a"] },
  yellow: { spring: ["#a2c45a", "#b2d066"], summer: ["#6a9440", "#5d883a"], autumn: ["#e8c13a", "#f0d050", "#d9a830"] },
  rust: { spring: ["#a8cc6a", "#9ac060"], summer: ["#5f8c3e", "#6a9746"], autumn: ["#b8652a", "#c9783a", "#a85a28"] },
  evg: ["#466f30", "#527c37", "#3d6329", "#5a8240"],
  pyra: ["#3f6a2b", "#4d7934", "#365d25", "#557f3a"],
  juniper: ["#4d7a40", "#5a8748", "#44703a", "#64904e"],
  pine: ["#3b5e33", "#476b3c", "#33522d"],
  olive: ["#6b7f5a", "#7d8f6a", "#5e7350"],
  tro: ["#3f7230", "#4b7f36", "#36652a", "#55893d"],
};
const BUD = ["#b9cc72", "#a9c062", "#c6d47e"];
const SEAS_M = { winter: [12, 1, 2], spring: [3, 4, 5], summer: [6, 7, 8], autumn: [9, 10, 11] };
const DECID_RX = /maple|trident|elm|zelkova|beech|hornbeam|larch|ginkgo|cherry|mume|crab|hawthorn|wisteria|pomegranate|chaenomeles|lagerstroemia|taxodium|oak/;

export function speciesLook(sp) {
  const id = sp?.id || "", grp = sp?.group || "evg";
  const decid = grp !== "tro" && (grp === "dec" || DECID_RX.test(id));
  const L = { id, grp, decid, leaf: "broad", mode: "cluster", leafS: .042, perTip: 5, pal: PAL.evg, gloss: false, blob: true, bark: decid ? "rough" : "smooth",
    twig: "#6e5444", pot: { shape: "rect", fin: grp === "con" ? "brown" : grp === "flw" ? "cream" : decid ? "slate" : "umber" }, soil: "aka", H: .44, r0: .03, recipe: null,
    flower: null, fruit: null,
    cfg: { sec: .028, n3: 2, l3: .38, padW: .6, padH: .42, padUp: .1, padMin: .03, droop: .12, rise: .14, fine: false } };
  const C = L.cfg;
  if (id === "trident") Object.assign(L, { recipe: "trident", leaf: "trident", leafS: .046, perTip: 4, pal: PAL.trident, bark: "trident", twig: "#8f7462", H: .36, r0: .021,
    pot: { shape: "round", fin: "glazeRed", w: .235, d: .235, h: .082, prof: "bowl" }, soil: "mossDome", dome: .024 });
  else if (/^pyracantha/.test(id)) Object.assign(L, { recipe: "pyracantha", leaf: "lance", mode: "shoot", leafS: .062, pal: PAL.pyra, gloss: true, blob: false, bark: "pyra", twig: "#6f5240", H: .3, r0: .0095,
    pot: { shape: "oval", fin: "darkClay", w: .23, d: .17, h: .085, prof: "rolled" }, soil: "soilmoss", flower: { col: ["#f6f1de", "#efe8d2", "#fbf7ea"], v: 0 }, fruit: { col: ["#e2501f", "#d63f1b", "#ee6a24", "#c93a1a"] } });
  else if (id === "juniper") Object.assign(L, { recipe: "juniper", leaf: "scale", mode: "pad", leafS: .06, perTip: 6, pal: PAL.juniper, bark: "juniper", twig: "#6d5a4c", H: .27, r0: .016,
    pot: { shape: "round", fin: "terracotta", w: .21, d: .21, h: .058, prof: "shallow" }, soil: "perlite" });
  else if (grp === "con" || /larch|taxodium/.test(id)) {
    const pine = /jbp|jwp|scots|mugo|pine|cedar|larch/.test(id), scale = /hinoki|cryptomeria|thuja|taxodium/.test(id);
    Object.assign(L, { leaf: scale ? "scale" : "needle", mode: pine ? "tuft" : "pad", leafS: pine ? .05 : .05, perTip: pine ? 3 : 6, pal: /yew/.test(id) ? ["#2f4a28", "#38542e", "#2a4224"] : pine ? PAL.pine : PAL.juniper,
      bark: pine ? "pine" : /yew|needlejuniper/.test(id) ? "juniper" : "rough", twig: "#5e4a3c", pot: { shape: "rect", fin: "brown" }, soil: "aka" });
    Object.assign(C, { padW: .62, padH: .36, droop: .14, rise: .1 });
    if (/larch|taxodium/.test(id)) L.pal = { spring: ["#a6cf6a", "#98c55e"], summer: ["#6a9a48", "#5e8e40"], autumn: ["#c98a3a", "#b8742e", "#d69a48"] };
  } else {
    L.leaf = /jmaple|fieldmaple/.test(id) ? "palm" : /elm|zelkova|hornbeam|boxwood|privet|serissa|myrtle|carmona|sageretia|cotoneaster|portulacaria|brt|satsuki|chaenomeles|hawthorn/.test(id) ? "small"
      : /ficus|jade|schefflera/.test(id) ? "tro" : /olive|pomegranate|lagerstroemia/.test(id) ? "lance" : "broad";
    L.leafS = { small: .036, tro: .07, palm: .05, lance: .045, broad: .046 }[L.leaf];
    L.perTip = L.leaf === "small" ? 6 : 4;
    L.pal = /jmaple|fieldmaple/.test(id) ? PAL.jmaple : /ginkgo/.test(id) ? PAL.yellow : /beech|oak/.test(id) ? PAL.rust : decid ? PAL.dec : /olive/.test(id) ? PAL.olive : grp === "tro" ? PAL.tro : PAL.evg;
    L.bark = /beech|hornbeam|jmaple|fieldmaple/.test(id) ? "smooth" : /ficus|jade|schefflera|portulacaria/.test(id) ? "ficus" : /olive|pomegranate|wisteria/.test(id) ? "rough" : decid ? "rough" : "smooth";
    L.gloss = grp === "tro" || /boxwood|privet|myrtle|carmona|satsuki|pyracantha|cotoneaster/.test(id);
    if (grp === "tro") { L.H = .46; L.r0 = .036; }
  }
  // çiçek ve meyve: türün takviminden (ay listeleri) mevsime çevrilir
  const FC = { hawthorn: [["#fbf7ee"], 0], crabapple: [["#f6d2dc", "#fbe7ec", "#e98aa6"], 1], mume: [["#f2a9bd", "#f7c7d4", "#fbe1e8"], 1], wisteria: [["#a88ad6", "#b9a0e0", "#9474c9"], 3],
    chaenomeles: [["#e0502f", "#ea6a44"], 1], cotoneaster: [["#f7efe9", "#f2d8d8"], 0], satsuki: [["#e0457a", "#f06a96", "#f4a0bf"], 2], lagerstroemia: [["#e679b4", "#ef9ac6"], 0],
    pomegranate: [["#e2421f", "#ef5f2c"], 1], bougainvillea: [["#c42f8e", "#d94ea4"], 2], serissa: [["#fbfaf6"], 1], carmona: [["#fbfaf6"], 1], olive: [["#f4f0dc"], 0] };
  for (const k in FC) if (id.startsWith(k) && !L.flower) L.flower = { col: FC[k][0], v: FC[k][1] };
  if (!L.fruit && /cotoneaster|hawthorn|crabapple/.test(id)) L.fruit = { col: /crab/.test(id) ? ["#c9302a", "#e0a030", "#b8282a"] : ["#c8281e", "#d8341f", "#b51f1a"], r: /crab/.test(id) ? .006 : .0035 };
  if (L.fruit && !L.fruit.r) L.fruit.r = .0052;
  return L;
}
/* tezgâh için: türün varsayılan görünümü (editör bu değerleri göstersin: boy cm, saksı şekli) */
export function lookDefaults(sp) { const L = speciesLook(sp); return { style: "moyogi", h: Math.round(L.H * 100), k: 1, pot: L.pot.shape, pc: null }; }
const seasonHas = (months, season) => !!months && months.some(m => SEAS_M[season].includes(m));

/* ---------- saksı geometrisi: süperelips taban çizgisi boyunca profil süpürme ---------- */
const PROF = { // [ölçek, dışa ofset (m), y (m)] — dipten başlayıp ağızdan içeri döner
  bowl: h => [[0, 0, .007], [.62, 0, .007], [.66, 0, 0], [.72, 0, 0], [.74, 0, .006], [.8, 0, .009], [.9, 0, .02], [.96, 0, .04], [.99, 0, h * .78], [1, 0, h - .006], [1, -.002, h], [1, -.007, h + .0005], [1, -.011, h - .003], [1, -.012, h - .012]],
  rolled: h => [[0, 0, .012], [.74, 0, .012], [.76, 0, 0], [.84, 0, 0], [.85, 0, .012], [.84, 0, .017], [.86, 0, .024], [.92, 0, .045], [.955, 0, h - .02], [.95, 0, h - .013], [.955, .004, h - .009], [1, .002, h - .004], [1, -.003, h + .002], [.985, -.008, h + .001], [.97, -.01, h - .008], [.965, -.012, h - .016]],
  shallow: h => [[0, 0, .008], [.84, 0, .008], [.86, 0, 0], [.94, 0, 0], [.95, 0, .009], [.94, 0, .013], [.955, 0, .02], [.98, 0, h - .016], [.985, .002, h - .012], [1, .003, h - .006], [1, 0, h + .001], [1, -.006, h + .001], [1, -.01, h - .004], [1, -.011, h - .012]],
  straight: h => [[0, 0, .014], [.92, 0, .014], [.96, 0, .02], [.985, 0, h * .5], [1, 0, h - .008], [1, .004, h - .004], [1, .004, h], [1, -.004, h + .002], [1, -.01, h - .002], [1, -.011, h - .01]],
  tray: h => [[0, 0, .006], [.9, 0, .006], [.95, 0, .012], [.99, 0, h * .7], [1, .002, h - .003], [1, -.003, h + .001], [1, -.008, h - .003], [1, -.009, h - .008]],
  foot: h => [[0, 0, 0], [.8, 0, 0], [1, 0, .003], [1, 0, h - .002], [.85, 0, h], [0, 0, h]],
};
const WALL = { bowl: .012, rolled: .012, shallow: .011, straight: .011, tray: .009, foot: 0 };
function superEll(th, rx, rz, n) { const c = Math.cos(th), s = Math.sin(th), e = 2 / n; return [rx * Math.sign(c) * Math.pow(Math.abs(c), e), rz * Math.sign(s) * Math.pow(Math.abs(s), e)]; }
function outline(rx, rz, n, segs) { const O = []; for (let i = 0; i < segs; i++) O.push(superEll(i / segs * TAU, rx, rz, n));
  return O.map((p, i) => { const a = O[(i + segs - 1) % segs], b = O[(i + 1) % segs]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * p[0] + nz * p[1] < 0) { nx = -nx; nz = -nz; } return [p[0], p[1], nx, nz]; }); }
function sweep(O, prof, hTop) {
  const segs = O.length, np = prof.length, pos = [], uv = [], idx = [];
  for (let j = 0; j < np; j++) { const [s, d, y] = prof[j]; for (let i = 0; i <= segs; i++) { const [x, z, nx, nz] = O[i % segs]; pos.push(x * s + nx * d, y, z * s + nz * d); uv.push(i / segs * 2, clamp(y / hTop, 0, 1)); } }
  const R = segs + 1; for (let j = 0; j < np - 1; j++) for (let i = 0; i < segs; i++) { const a = j * R + i, b = a + R; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // dış duvar dışa baksın; bakmıyorsa sarımı çevir
  let jo = 0; for (let j = 0; j < np; j++) if (prof[j][0] * 1 + prof[j][1] * 10 > prof[jo][0] + prof[jo][1] * 10) jo = j;
  const n = g.attributes.normal, k = jo * R; if (n.getX(k) * O[0][2] + n.getZ(k) * O[0][3] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  // dikiş: ilk ve son sütunun normallerini eşitle
  const nn = g.attributes.normal; for (let j = 0; j < np; j++) { const a = j * R, b = a + segs; const x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
const POT_DEF = { rect: { w: .3, d: .21, h: .075, n: 7, prof: "straight", feet: 4 }, oval: { w: .31, d: .22, h: .07, n: 2, prof: "rolled" }, round: { w: .25, d: .25, h: .085, n: 2, prof: "bowl" },
  deep: { w: .17, d: .17, h: .19, n: 6, prof: "straight", feet: 4 }, tray: { w: .32, d: .32, h: .034, n: 2, prof: "tray" } };
function makePot(spec, fin) {
  const n = spec.n, rx = spec.w / 2, rz = spec.d / 2, h = spec.h, O = outline(rx, rz, n, n > 2 ? 72 : 56), prof = PROF[spec.prof](h), parts = [sweep(O, prof, h + .002)];
  let lift = 0;
  if (spec.feet) { lift = .012; const F = outline(.016, .016, 4, 12); for (let k = 0; k < spec.feet; k++) { const a = TAU * (k + .5) / spec.feet, [x, z] = superEll(a, rx * .74, rz * .74, n);
    const fg = sweep(F, PROF.foot(lift + .004), lift); fg.translate(x, 0, z); parts.push(fg); } parts[0].translate(0, lift, 0); }
  const geo = parts.length > 1 ? THREE.mergeGeometries(parts) : parts[0]; parts.forEach(p => p !== geo && p.dispose());
  const m = new THREE.Mesh(geo, potMat(fin)); m.castShadow = m.receiveShadow = true; m.name = "pot";
  const wall = WALL[spec.prof], top = h + lift - .006;
  return { mesh: m, top, inner: { rx: rx - wall - .001, rz: rz - wall - .001, n }, rim: h + lift };
}
/* toprak yüzeyi: iç çizgiyi izleyen kutupsal ızgara; yosunda kubbe */
function makeSoil(inner, y0, dome, kind, season) {
  const segs = 48, rings = 8, O = outline(inner.rx, inner.rz, inner.n, segs), pos = [], uv = [], idx = [];
  const hAt = q => y0 + dome * Math.pow(Math.max(0, 1 - q * q), .7);
  pos.push(0, hAt(0), 0); uv.push(0, 0);
  for (let k = 1; k <= rings; k++) { const q = k / rings; for (let i = 0; i < segs; i++) { const x = O[i][0] * q, z = O[i][1] * q, b = (fbm3(x * 40, 0, z * 40, 2) - .5) * (kind === "moss" ? .006 : .002) * (1 - q * q);
    pos.push(x, hAt(q) + b, z); uv.push(x / .09, z / .09); } }
  for (let i = 0; i < segs; i++) idx.push(0, 1 + (i + 1) % segs, 1 + i);
  for (let k = 1; k < rings; k++) for (let i = 0; i < segs; i++) { const a = 1 + (k - 1) * segs + i, b = 1 + (k - 1) * segs + (i + 1) % segs, c = a + segs, d = b + segs; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, soilMat(kind, season)); m.receiveShadow = true; m.castShadow = kind === "moss"; m.name = "soil";
  const heightAt = (x, z) => { const q = Math.hypot(x / inner.rx, z / inner.rz); return hAt(Math.min(1, q)); };
  return { mesh: m, heightAt };
}

/* ---------- reçeteler: kullanıcının üç ağacı (fotoğraflardan) ---------- */
const P3 = a => a.map(([x, y, z]) => V(x, y, z));
function recipeTrident(S, Lk, cfg, r, sc, k) {
  const j = () => (r() - .5) * .006 * sc;
  // eğik çıkış → yumrulu dirsek (eski kesim izi) → S kıvrımı → tepe
  const tp = P3([[.034, -.014, 0], [.03, .018, .002], [.008, .056, .008], [-.026, .094, .012], [-.046, .122, .012], [-.05, .146, .006], [-.058, .172, -.004], [-.074, .202, -.008], [-.09, .228, -.004], [-.1, .25, 0]])
    .map((p, i) => p.multiplyScalar(sc).add(V(i > 2 ? j() : 0, 0, i > 2 ? j() : 0)));
  const r0 = Lk.r0 * k * Math.sqrt(sc);
  const T = limb(S, tp, r0, r0 * .2, 0, { prof: [[0, 1], [.3, .9], [.4, .86], [.47, .95], [.53, .6], [.75, .45], [1, .2]],
    knobs: [{ t: .45, a: -.6, amp: .8, w: .011 * sc }, { t: .5, a: 2.4, amp: .4, w: .008 * sc }, { t: .3, a: 1.4, amp: .15, w: .02 * sc }], flare: 1.15, lobes: 5 });
  S.trunk = T;
  const B = [[.4, 2.5, -.45, .08], [.46, -1.25, 1.0, .04], [.55, .15, .02, .085], [.63, 3.3, -.1, .095], [.72, -2.1, .2, .07], [.81, 1.35, .12, .065], [.9, .4, .35, .05], [.95, 2.6, .3, .045]];
  for (const [t, az, el, len] of B) primary(S, T, t, az + (r() - .5) * .3, el, len * sc * (.9 + r() * .2), cfg, r);
  // tepe: gövdenin devamı
  const e = T.at(1), ap = limb(S, [e, e.clone().add(V(-.006, .016, .004).multiplyScalar(sc)), e.clone().add(V(-.002, .03, .006).multiplyScalar(sc))], T.r(1) * .9, T.r(1) * .25, 1);
  ramify(S, ap, mkPad(S, ap.at(1).clone().add(V(0, .006 * sc, 0)), .05 * sc, .024 * sc), cfg, r);
  S.roots = { n: 6, len: 2.6, r: .5 };
}
function recipePyracantha(S, Lk, cfg, r, sc, k) {
  const r0 = Lk.r0 * k * Math.sqrt(sc);
  const tp = P3([[-.05, -.012, 0], [-.046, .015, .002], [-.03, .05, .006], [0, .082, .01], [.032, .104, .008], [.05, .118, .004]]).map(p => p.multiplyScalar(sc));
  const T = limb(S, tp, r0, r0 * .62, 0, { prof: [[0, 1], [.5, .82], [1, .62]], knobs: [{ t: .62, a: 1.2, amp: .25, w: .006 * sc }], flare: .7, lobes: 4 }); S.trunk = T;
  const e = T.at(1);
  // önder: yukarı ve hafif sağa, sonra dikleşir
  const lead = limb(S, P3([[0, 0, 0], [.022, .045, -.006], [.034, .1, -.01], [.04, .15, .004], [.046, .19, .012]]).map(p => p.multiplyScalar(sc).add(e)), T.r(1) * .9, r0 * .2, 1, { tp: .8 });
  const pL = mkPad(S, lead.at(1).clone().add(V(0, .01 * sc, 0)), .07 * sc, .045 * sc); ramify(S, lead, pL, cfg, r, { dens: 1.3 });
  // sarkan yan dal: yatay çıkıp saksı kenarından aşağı iner
  const s2 = T.at(.78), drop = limb(S, [s2, s2.clone().add(V(.05, .01, .03).multiplyScalar(sc)), s2.clone().add(V(.1, -.004, .05).multiplyScalar(sc)), s2.clone().add(V(.145, -.04, .05).multiplyScalar(sc)), s2.clone().add(V(.165, -.1, .04).multiplyScalar(sc))], T.r(.78) * .62, r0 * .14, 1, { tp: .8 });
  ramify(S, drop, mkPad(S, drop.at(.75).clone(), .07 * sc, .06 * sc), { ...cfg, shootLen: .8 }, r, { dens: 1.2 });
  // önderden sağa uzanan dal ve arkaya/sola küçük dallar
  primary(S, lead, .45, .1, .12, .11 * sc, cfg, r, { ratio: .7 });
  primary(S, lead, .7, 2.6, .35, .08 * sc, cfg, r, { ratio: .6 });
  primary(S, T, .3, 2.9, .75, .06 * sc, cfg, r, { ratio: .45 });
  primary(S, lead, .25, -1.6, .2, .07 * sc, cfg, r, { ratio: .55 });
  S.roots = { n: 4, len: 2.2, r: .45 };
}
function recipeJuniper(S, Lk, cfg, r, sc, k) {
  const r0 = Lk.r0 * k * Math.sqrt(sc);
  const base = limb(S, P3([[0, -.012, 0], [0, .012, 0], [.003, .028, 0]]).map(p => p.multiplyScalar(sc)), r0, r0 * .82, 0, { flare: .9, lobes: 6 }); S.trunk = base;
  const o = base.at(1);
  const stem = (pts, ra, rb, pad, lvl = 0) => { const L = limb(S, [o.clone(), ...P3(pts).map(p => p.multiplyScalar(sc))], ra, rb, lvl, { tp: .8 });
    if (pad) { const c = L.at(1).clone().add(V(0, pad[2] * sc, 0)); ramify(S, L, mkPad(S, c, pad[0] * sc, pad[1] * sc), cfg, r, { dens: 1.1 }); } return L; };
  const rb = r0 * .72;
  // iki ana gövde + ince gövdeler; tepede geniş, sarkık sprey yastıkları
  const A = stem([[-.018, .07, .012], [-.045, .125, .02], [-.07, .175, .016], [-.088, .205, .01]], rb, rb * .3, [.062, .032, .0]);
  const Bt = stem([[.02, .07, -.01], [.042, .122, -.016], [.062, .17, -.01], [.08, .2, 0]], rb * .95, rb * .3, [.06, .032, .0]);
  stem([[-.024, .07, .044], [-.04, .13, .06], [-.046, .185, .062]], rb * .55, rb * .15, [.06, .03, .002], 1);
  stem([[.008, .08, -.04], [.004, .15, -.06], [0, .2, -.06]], rb * .5, rb * .15, [.06, .03, .004], 1);
  stem([[.012, .085, .028], [.02, .16, .03], [.016, .22, .02]], rb * .5, rb * .15, [.055, .028, .004], 1);
  primary(S, A, .45, 3.0, .1, .09 * sc, cfg, r, { ratio: .55, padW: .6, padH: .5 });
  primary(S, Bt, .5, .2, .05, .09 * sc, cfg, r, { ratio: .55, padW: .6, padH: .5 });
  primary(S, A, .7, 2.0, .25, .07 * sc, cfg, r, { ratio: .5 });
  primary(S, Bt, .72, -.9, .3, .065 * sc, cfg, r, { ratio: .5 });
  // kırmızı ip (tel izi yerine küçük bir bağ)
  S.string = { L: A, t: .32 };
  S.roots = { n: 5, len: 2.4, r: .4, fine: 11 };
}

/* genel stiller: garden.js STYLE tablosundan (aynı biçimler) */
const STYLE = {
  chokkan: { nB: 8, t: [.24, .9], tip: .22, len: t => lerp(.56, .2, t), up: t => lerp(-.12, .22, t),
    trunk: (H, r) => [0, 1, 2, 3, 4, 5].map(i => V((r() - .5) * H * .012 * i, H * .86 * i / 5, (r() - .5) * H * .012 * i)) },
  shakan: { nB: 6, t: [.32, .92], len: t => lerp(.5, .24, t), up: t => lerp(-.05, .3, t),
    trunk: (H, r) => [0, 1, 2, 3, 4, 5].map(i => { const s = i / 5; return V(Math.sin(.5) * H * .82 * s + Math.sin(s * 3) * H * .03 - H * .15, Math.cos(.5) * H * .82 * s, (r() - .5) * H * .03 * s); }) },
  hankengai: { nB: 6, t: [.32, 1], len: t => lerp(.4, .26, t), up: () => .08,
    trunk: H => [[0, 0], [.04, .2], [.14, .34], [.3, .37], [.46, .27], [.6, .13], [.7, .03]].map(([x, y]) => V(x * H - H * .12, y * H, 0)),
    apex: (H, T) => [{ c: V(.1 * H, .45 * H, 0), rx: H * .2, ry: H * .1 }, { c: T.at(1).add(V(.04 * H, 0, 0)), rx: H * .16, ry: H * .08 }] },
  kengai: { nB: 9, t: [.28, 1], len: t => lerp(.34, .22, t), up: () => .04,
    trunk: H => { const X = Math.max(.8 * H, .42); return [[0, 0], [.05 * H, .15 * H], [.16 * H, .21 * H], [X * .58, .15 * H], [X * .9, -.02 * H], [X, -.34 * H], [X * .96, -.66 * H], [X * .9, -.94 * H]].map(([x, y]) => V(x - .03, y, 0)); },
    apex: (H, T) => [{ c: V(.09 * H, .38 * H, 0), rx: H * .18, ry: H * .09 }, { c: T.at(1).add(V(0, -.03 * H, 0)), rx: H * .17, ry: H * .09 }] },
  bunjin: { nB: 3, t: [.8, .97], tip: .4, len: () => .24, up: () => .05,
    trunk: H => [0, 1, 2, 3, 4, 5, 6].map(i => { const s = i / 6; return V(Math.sin(s * 3.4) * H * .13, H * 1.02 * s, Math.sin(s * 2.1 + 1) * H * .05); }),
    apex: (H, T) => [{ c: T.at(1).add(V(0, H * .05, 0)), rx: H * .15, ry: H * .07 }] },
  hoki: { nB: 9, t: [.86, 1], tip: .5, len: () => .42, up: () => .75,
    trunk: H => [0, 1, 2, 3, 4].map(i => V(0, H * .44 * i / 4, 0)),
    apex: (H, T) => [{ c: T.at(1).add(V(0, H * .5, 0)), rx: H * .34, ry: H * .17 }] },
};
function recipeGeneric(S, Lk, cfg, r, H, k, style) {
  const ST = style && style !== "moyogi" ? STYLE[style] : null;
  let tp;
  if (!ST) { tp = [V(0, -.012, 0)]; let x = 0, z = 0; const lean = (r() - .5) * .5;
    for (let i = 1; i <= 5; i++) { x += (r() - .5) * H * .16 + lean * H * .05; z += (r() - .5) * H * .1; if (i === 5) { x *= .4; z *= .4; } tp.push(V(x, H * .8 * i / 5, z)); } }
  else { tp = ST.trunk(H, r); tp.unshift(tp[0].clone().add(V(0, -.012, 0))); }
  const r0 = Lk.r0 * k * (style === "bunjin" ? .6 : 1) * Math.sqrt(H / .44);
  const T = limb(S, tp, r0, r0 * (ST?.tip ?? .26), 0, { flare: style === "kengai" ? .6 : 1, lobes: 5, tp: .75, knobs: [{ t: .3 + r() * .3, a: r() * TAU, amp: .18, w: r0 * 1.2 }] }); S.trunk = T;
  const nB = ST?.nB || 6, ga = 2.39996, [t0, t1] = ST?.t || [.36, .9], spread = Lk.grp === "con" ? 1.15 : 1;
  for (let i = 0; i < nB; i++) {
    const t = lerp(t0, t1, i / Math.max(1, nB - 1)), a = i * ga + r() * .6 + 1, len = H * (ST ? ST.len(t) : lerp(.5, .26, t)) * spread * (.8 + r() * .4) * .9, up = (ST ? ST.up(t) : lerp(-.05, .35, t)) + (r() - .5) * .2;
    primary(S, T, t, a, Math.atan(up), len, cfg, r, { ratio: .55, droop: cfg.droop * (style === "kengai" || style === "hankengai" ? 1 : .6) });
  }
  const apex = ST?.apex ? ST.apex(H, T) : [{ c: T.at(1).add(V(0, H * .07, 0)), rx: H * .2, ry: H * .1 }];
  for (const A of apex) { // tepe yastığı: gövdenin en yakın noktasından bir dal
    let bt = 1, bd = 1e9; for (let i = 0; i <= 20; i++) { const d = T.at(i / 20).distanceTo(A.c); if (d < bd && i > 8) { bd = d; bt = i / 20; } }
    const s = T.at(bt), L = limb(S, [s, s.clone().lerp(A.c, .5).add(V(0, A.ry * .3, 0)), A.c.clone().add(V(0, -A.ry * .2, 0))], T.r(bt) * .8, T.r(bt) * .2, 1);
    ramify(S, L, mkPad(S, A.c.clone(), A.rx, A.ry * 1.0), cfg, r, { dens: 1.4 });
  }
  S.roots = { n: style === "kengai" || style === "bunjin" ? 3 : 5, len: 2.6, r: .5 };
}

/* ---------- ana işlev ---------- */
export function makeBonsai(tree = {}, sp, season = "summer", phase = null, opts = {}) {
  const t0 = performance.now(), Lk = speciesLook(sp), lk = tree.look || {}, style = lk.style || "moyogi", id = String(tree.id ?? "x") + Lk.id;
  const r = rngOf(id), det = opts.detail ?? 1, grp = new THREE.Group(); grp.name = "bonsai";
  // evre: dormant/waking/active/autumn (index.html treePhase) yoksa mevsimden
  const ph = phase || (Lk.decid ? { winter: "dormant", spring: "active", summer: "active", autumn: "autumn" }[season] : null);
  const bare = Lk.decid && (ph === "dormant" || ph === "waking"), budding = Lk.decid && ph === "waking";
  const autumn = Lk.decid && ph === "autumn", fresh = Lk.decid && ph === "active" && season === "spring";
  const signature = Lk.recipe && style === "moyogi";
  // saksı: seçilen şekil/renk; yoksa türün kendi saksısı
  const fin = lk.pc && FIN[lk.pc] ? lk.pc : Lk.pot.fin;
  let pspec;
  if (lk.pot && POT_DEF[lk.pot] && !(signature && Lk.pot.prof && lk.pot === Lk.pot.shape)) pspec = { ...POT_DEF[lk.pot] };
  else if (!signature && style !== "moyogi") pspec = { ...POT_DEF[style === "kengai" ? "deep" : style === "bunjin" ? "tray" : Lk.pot.shape] };
  else pspec = Lk.pot.prof ? { w: Lk.pot.w, d: Lk.pot.d, h: Lk.pot.h, n: Lk.pot.shape === "oval" || Lk.pot.shape === "round" ? 2 : 6, prof: Lk.pot.prof } : { ...POT_DEF[Lk.pot.shape] };
  const H = lk.h ? lk.h / 100 : Lk.H, k = lk.k || 1, sc = H / Lk.H;
  { const f = clamp(Math.sqrt(H / (signature ? Lk.H : .44)), .82, 1.3); pspec.w *= f; pspec.d *= f; pspec.h *= Math.sqrt(f); } // saksı ağaçla birlikte büyür/küçülür
  const pot = makePot(pspec, fin); grp.add(pot.mesh);
  // toprak yüzeyi: türün tarzında (ama saksı değiştiyse de aynı)
  const sk = Lk.soil === "mossDome" ? "moss" : Lk.soil === "soilmoss" ? "soilmoss" : Lk.soil === "perlite" ? "perlite" : "aka";
  const dome = Lk.soil === "mossDome" ? Lk.dome * Math.min(1, pspec.h / .07) : sk === "aka" ? .004 : .003;
  const soil = makeSoil(pot.inner, pot.top - (Lk.soil === "mossDome" ? .002 : .004), dome, sk, season); grp.add(soil.mesh);

  // ağaç iskeleti
  const cfg = { ...Lk.cfg, fine: bare };
  if (Lk.mode === "shoot") Object.assign(cfg, { shoot: true, sec: .022, n3: 1, l3: .45, padW: .7, padH: .6, droop: .05, rise: .2 });
  if (Lk.recipe === "trident") Object.assign(cfg, { sec: .02, n3: 3, l3: .42, padW: .62, padH: .5, droop: .1, rise: .18 });
  if (Lk.recipe === "juniper") Object.assign(cfg, { sec: .02, n3: 2, l3: .4, padW: .65, padH: .5, droop: .1, rise: .2 });
  if (Lk.grp === "con" && Lk.mode === "tuft") Object.assign(cfg, { sec: .03, n3: 2, l3: .3 });
  { const g = Math.max(1, (signature ? sc : H / .44) * .9); cfg.sec *= g; }
  if (!signature && STYLE[style]?.nB > 7) cfg.maxSec = 3;
  const S = { limbs: [], pads: [], tips: [], trunk: null, roots: null, string: null };
  if (signature) ({ trident: recipeTrident, pyracantha: recipePyracantha, juniper: recipeJuniper })[Lk.recipe](S, Lk, cfg, r, sc, k);
  else recipeGeneric(S, Lk, cfg, r, H, k, style);

  // ağacın tabanı: toprak yüzeyine (yosun kubbesinde kubbe yüksekliğine) oturur
  const tb = S.trunk.at(0), baseY = soil.heightAt(tb.x, tb.z);
  const tree3 = new THREE.Group(); tree3.position.y = baseY; grp.add(tree3);

  /* odun: gövde, dallar, kökler */
  const W = new Wood(), twigC = hexRGB(Lk.twig), budC = hexRGB("#8a4a34");
  const colFn = (t, rad, p) => { const yo = p.y; const w = sstep(.0012, .007, rad), ao = .62 + .38 * sstep(-.004, .03, yo);
    return [lerp(twigC[0] / .62, 1, w) * ao, lerp(twigC[1] / .62, 1, w) * ao, lerp(twigC[2] / .62, 1, w) * ao].map(v => Math.min(v, 1.3)); };
  const rootsAz = []; if (S.roots) for (let i = 0; i < S.roots.n; i++) rootsAz.push(i / S.roots.n * TAU + r() * .6);
  const RS = Math.max(1, sc) * Math.max(1, k);
  for (const L of S.limbs) {
    const r0 = L.r(0) / RS, segLen = [.006, .01, .012, .012, .01][L.level] * Math.max(1, sc), segs = clamp(Math.ceil(L.len / segLen), L.level >= 3 ? 2 : 3, L.level ? 20 : 44);
    let radial = r0 > .012 ? 16 : r0 > .006 ? 11 : r0 > .003 ? 8 : r0 > .0015 ? 6 : r0 > .0008 ? 4 : 3;
    if (det < 1) radial = Math.max(3, Math.round(radial * .7));
    const pts = L.curve.getSpacedPoints(segs), o = L.o;
    const rf = (t, a, p) => { let rr = L.r(t);
      if (o.flare) { const fl = Math.exp(-t * L.len / (L.r0 * 1.6)); let lob = 0; for (const az of rootsAz) lob = Math.max(lob, Math.pow(Math.max(0, Math.cos(a - az)), 6)); rr *= 1 + o.flare * fl * (.45 + .55 * lob); }
      if (o.knobs) for (const K of o.knobs) rr *= 1 + K.amp * Math.exp(-Math.pow((t - K.t) * L.len / K.w, 2)) * Math.pow(.5 + .5 * Math.cos(a - K.a), 2);
      if (L.level === 0 && p) rr *= 1 + (fbm3(p.x * 70 + Math.cos(a) * .6, p.y * 45, p.z * 70 + Math.sin(a) * .6, 2) - .5) * .22;
      return rr; };
    W.tube(pts, rf, radial, colFn, L.level === 0 ? .06 : .05);
  }
  // yüzey kökleri (nebari) ve ardıçta ince kökler toprağın üstünde
  if (S.roots) { const R0 = S.trunk.r0;
    rootsAz.forEach(az => { const L = R0 * S.roots.len * (.8 + r() * .4), d = V(Math.cos(az), 0, Math.sin(az)), s = tb.clone().addScaledVector(d, R0 * .3);
      const c = new THREE.CatmullRomCurve3([s.clone().setY(tb.y + .012), s.clone().addScaledVector(d, L * .45).setY(tb.y + .004), s.clone().addScaledVector(d, L).add(V((r() - .5) * L * .3, 0, (r() - .5) * L * .3)).setY(tb.y - .003)]);
      W.tube(c.getSpacedPoints(6), t => R0 * S.roots.r * lerp(1, .2, t), 7, colFn); });
    for (let i = 0; i < (S.roots.fine || 0); i++) { const az = r() * TAU, d = V(Math.cos(az), 0, Math.sin(az)), L = .03 + r() * .05, s = tb.clone().addScaledVector(d, R0 * .7);
      const pts = []; for (let q = 0; q <= 6; q++) { const p = s.clone().addScaledVector(rotY(d, Math.sin(q * 1.3 + az * 3) * .25), L * q / 6); p.y = soil.heightAt(p.x, p.z) - baseY + .0012 - q * .0002; pts.push(p); }
      W.tube(pts, t => lerp(.0018, .0006, t), 4, () => [.62, .5, .42]); } }
  if (S.string) { const p = S.string.L.at(S.string.t), tg = S.string.L.tan(S.string.t), rr = S.string.L.r(S.string.t) + .0012, tor = new THREE.TorusGeometry(rr, .0011, 5, 14);
    tor.lookAt(tg); tor.translate(p.x, p.y, p.z); W.addGeo(tor, [1.6, .12, .1]); tor.dispose(); }
  const woodM = new THREE.Mesh(W.geometry(), woodMat(Lk.bark)); woodM.castShadow = woodM.receiveShadow = true; woodM.name = "wood"; tree3.add(woodM);

  /* yapraklar */
  const leafOn = !bare || budding;
  const pal = Array.isArray(Lk.pal) ? Lk.pal : budding ? BUD : autumn ? Lk.pal.autumn : fresh ? Lk.pal.spring : Lk.pal.summer;
  const cols = pal.map(c => new THREE.Color(c));
  const winterTint = !Lk.decid && season === "winter" ? new THREE.Color(Lk.recipe === "juniper" || Lk.leaf === "scale" ? "#8a8058" : "#7f8a60") : null;
  const cards = [];
  const pushCard = (p, d, f, w, l, pad, vi) => cards.push({ p, d, f, w, l, pad, vi, ci: 0 });
  if (leafOn) {
    const s0 = Lk.leafS * Math.pow(H / (signature ? Lk.H : .44), .55) * (budding ? .35 : autumn ? .95 : 1), dens = det * (budding ? .5 : autumn ? .82 : 1);
    const tmp = V();
    for (const T of S.tips) {
      if (r() > dens) continue;
      const pad = T.pad;
      if (Lk.mode === "cluster") {
        const n = Math.max(1, Math.round(Lk.perTip * (T.lvl >= 3 ? 1 : .8)));
        for (let i = 0; i < n; i++) { const d = T.d.clone().multiplyScalar(.7).addScaledVector(UP, .55).add(rndIn(r, tmp).multiplyScalar(.75)).normalize();
          const f = UP.clone().add(rndIn(r, tmp).multiplyScalar(.6)).normalize(), s = s0 * (.75 + r() * .5);
          pushCard(T.p.clone().add(rndIn(r, tmp).multiplyScalar(s * .25)), d, f, s, s, pad, r() * 4 | 0); }
        if (T.L && T.lvl >= 2 && !budding) for (const tt of [.3, .55, .8]) { const p = T.L.at(tt), d = rotY(T.L.tan(tt), (r() - .5) * 3).addScaledVector(UP, .4).normalize(), s = s0 * (.7 + r() * .4);
          pushCard(p, d, UP.clone().add(rndIn(r, tmp).multiplyScalar(.5)).normalize(), s, s, pad, r() * 4 | 0); }
      } else if (Lk.mode === "pad") {
        const n = Lk.perTip;
        for (let i = 0; i < n; i++) { const out = V(T.p.x - pad.c.x, 0, T.p.z - pad.c.z); const rd = Math.min(1, out.length() / pad.rx); out.add(rndIn(r, tmp).setY(0).multiplyScalar(pad.rx * .6)).normalize();
          const d = out.clone().addScaledVector(T.d, .3).addScaledVector(UP, .2 - .9 * rd * rd - r() * .35).normalize(), f = UP.clone().addScaledVector(out, .25).add(rndIn(r, tmp).multiplyScalar(.35)).normalize();
          const s = s0 * (.75 + r() * .5), p = T.p.clone().add(rndIn(r, tmp).multiplyScalar(pad.rx * .3)); p.y += pad.ry * (r() * .5 - .35);
          pushCard(p, d, f, s * .8, s, pad, r() * 4 | 0); }
      } else if (Lk.mode === "tuft") {
        if (T.lvl < 2) continue; const d = T.d.clone().addScaledVector(UP, 1.2).normalize(), s = s0 * (.8 + r() * .4);
        for (let i = 0; i < 3; i++) { const f = V().crossVectors(d, V(1, 0, 0)).normalize().applyAxisAngle(d, i * Math.PI / 3 + r()); pushCard(T.p.clone(), d, f, s * .9, s, pad, r() * 4 | 0); }
      } else if (Lk.mode === "shoot") {
        if (T.L && T.lvl >= 2) { const nn = Math.max(1, Math.round(T.L.len / .015)); for (let i = 0; i < nn; i++) { const tt = (i + .6) / (nn + .2), p = T.L.at(tt), tg = T.L.tan(tt), side = i % 2 ? 1 : -1;
          const d = rotY(tg, side * (.6 + r() * .5)).addScaledVector(UP, .25 + r() * .3).normalize(), f = UP.clone().add(rndIn(r, tmp).multiplyScalar(.5)).normalize(), s = s0 * (.75 + r() * .4);
          pushCard(p, d, f, s * .85, s, pad, r() * 4 | 0); } }
        const d = T.d.clone().addScaledVector(UP, .5).normalize(), s = s0 * (.8 + r() * .4);
        pushCard(T.p.clone(), d, UP.clone().add(rndIn(r, tmp).multiplyScalar(.5)).normalize(), s * .7, s, pad, r() * 4 | 0);
      }
    }
  }
  const CMAX = Math.round(1600 * det); // bütçe: fazlaysa seyrelt, kalanları biraz büyüt
  if (cards.length > CMAX) { const g = Math.sqrt(cards.length / CMAX); for (let i = cards.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [cards[i], cards[j]] = [cards[j], cards[i]]; } cards.length = CMAX; for (const C of cards) { C.w *= g; C.l *= g; } }
  if (cards.length) tree3.add(cardMesh(cards, leafMat(Lk.leaf, Lk.gloss), cols, winterTint, r, "leaves"));
  // yastık dolgusu: kartların altında koyu yumuşak hacim (yastıklar delik deşik görünmesin)
  if (leafOn && !budding && Lk.blob && cards.length) { // dolgu, kartların gerçek dağılımına oturur (kartı az yastığa dolgu yok)
    const acc = new Map(); for (const C of cards) { if (!C.pad) continue; const x = C.p.x + C.d.x * C.l * .45, y = C.p.y + C.d.y * C.l * .45, z = C.p.z + C.d.z * C.l * .45;
      let A = acc.get(C.pad); if (!A) acc.set(C.pad, A = [0, 0, 0, 0, 0, 0, 0]); A[0]++; A[1] += x; A[2] += y; A[3] += z; A[4] += x * x; A[5] += y * y; A[6] += z * z; }
    const fits = []; for (const [pad, A] of acc) { if (A[0] < 10) continue; const n = A[0], mx = A[1] / n, my = A[2] / n, mz = A[3] / n;
      const sx = Math.sqrt(Math.max(0, A[4] / n - mx * mx)), sy = Math.sqrt(Math.max(0, A[5] / n - my * my)), sz = Math.sqrt(Math.max(0, A[6] / n - mz * mz)), k = Lk.mode === "pad" ? (Lk.recipe ? .85 : .7) : autumn ? .66 : .74;
      fits.push([V(mx, my - sy * .15, mz), Math.max(sx * k, .006), Math.max(sy * k, Math.max(sx, sz) * k * .55), Math.max(sz * k, .006), pad.i]); }
    if (fits.length) { const bm = new THREE.InstancedMesh(BLOB(), blobMat(), fits.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
      fits.forEach(([cen, rx, ry, rz, pi], i) => { m4.compose(cen, q.setFromAxisAngle(UP, r() * TAU), V(rx, ry, rz)); bm.setMatrixAt(i, m4);
        c.copy(cols[pi % cols.length]); if (winterTint) c.lerp(winterTint, .3); c.multiplyScalar(.4); bm.setColorAt(i, c); });
      bm.castShadow = true; bm.receiveShadow = true; bm.computeBoundingSphere(); bm.name = "padfill"; tree3.add(bm); }
  }
  /* çiçek ve meyve */
  const flowering = Lk.flower && !bare && (sp?.cal?.flower ? seasonHas(sp.cal.flower, season) : season === "spring") && ph !== "autumn";
  const fruiting = Lk.fruit && (sp?.cal?.fruit ? seasonHas(sp.cal.fruit, season) : season === "autumn");
  const unripe = Lk.fruit && !fruiting && season === "summer";
  if (flowering) { const fc = [], fcols = Lk.flower.col.map(c => new THREE.Color(c)), tmp = V();
    for (const T of S.tips) { if (T.lvl < 2 || r() > .55 * det) continue; const hang = Lk.flower.v === 3, d = hang ? V(0, -1, 0).add(rndIn(r, tmp).multiplyScalar(.3)).normalize() : T.d.clone().addScaledVector(UP, 1).normalize();
      const s = Lk.leafS * (Lk.flower.v === 2 ? 1.1 : Lk.flower.v === 3 ? 1.6 : .9) * (.8 + r() * .4), p = T.p.clone().addScaledVector(UP, hang ? -.004 : .002);
      const h = V(-d.z, 0, d.x); if (h.lengthSq() < 1e-6) h.set(1, 0, 0); h.normalize(); h.applyAxisAngle(d, r() * 3); const h2 = V().crossVectors(d, h).normalize();
      if (hang) fc.push({ p, d, f: h, w: s, l: s, pad: T.pad, vi: Lk.flower.v, ci: -1 });
      else { const ho = V(T.d.x, 0, T.d.z); if (ho.lengthSq() < 1e-6) ho.set(1, 0, 0); ho.normalize().applyAxisAngle(UP, (r() - .5) * 1.2);
        const dd = ho.clone().addScaledVector(UP, .35).normalize(), ff = UP.clone().addScaledVector(ho, .55).normalize();
        fc.push({ p: p.clone().addScaledVector(ho, -s * .45).addScaledVector(UP, .004), d: dd, f: ff, w: s, l: s, pad: T.pad, vi: Lk.flower.v, ci: -1 }); } }
    if (fc.length) tree3.add(cardMesh(fc, flowerMat(), fcols, null, r, "flowers", 1.8));
  }
  if (fruiting || unripe) { const pos = [], tmp = V(), R = Lk.fruit.r * (unripe ? .8 : 1);
    for (const T of S.tips) { if (T.lvl < 2 || r() > (Lk.recipe ? .5 : .3) || pos.length > 190 * det) continue; const n = 7 + (r() * 8 | 0), c = T.p.clone().addScaledVector(UP, -R * 1.6).addScaledVector(T.d, -R);
      for (let i = 0; i < n; i++) { const o = rndIn(r, tmp).multiplyScalar(R * 3.4); o.y = -Math.abs(o.y) * .7; pos.push([c.clone().add(o), o.clone().normalize()]); } }
    if (pos.length) { const im = new THREE.InstancedMesh(BERRY(), berryMat(), pos.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color(), fcol = (unripe ? ["#9aaa48", "#a8b452", "#b9b85a"] : Lk.fruit.col).map(x => new THREE.Color(x));
      pos.forEach(([p, n], i) => { const s = R * (.85 + r() * .3); m4.compose(p, q.setFromUnitVectors(UP, n.lengthSq() > .01 ? n.clone().normalize() : V(0, -1, 0)), V(s, s, s)); im.setMatrixAt(i, m4);
        cc.copy(fcol[r() * fcol.length | 0]); if (season === "winter" && !unripe) cc.multiplyScalar(.88); im.setColorAt(i, cc); });
      im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = "berries"; tree3.add(im); } }

  /* kış tomurcukları: çıplak yaprak dökenlerde uçlarda sivri, kızıl kahve tomurcuklar (trident fotoğrafındaki gibi) */
  if (bare && !budding) { const tips = S.tips.filter(T => T.lvl >= 3); if (tips.length) {
    const im = new THREE.InstancedMesh(BUDG(), bitsMat(), tips.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), bc = ["#5e3c2c", "#6a4432", "#4e3226"];
    tips.forEach((T, i) => { const s = .0008 * (.8 + r() * .4) * Math.pow(sc, .3); m4.compose(T.p, q.setFromUnitVectors(UP, T.d.clone().normalize()), V(s, s * 3.4, s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(bc[r() * 3 | 0])); });
    im.castShadow = true; im.computeBoundingSphere(); im.name = "buds"; tree3.add(im); } }
  /* toprak üstü süsler: perlit/pomza taneleri, küçük yuvarlak taş */
  { const bits = [], inner = pot.inner;
    const spot = (minR) => { for (let tries = 0; tries < 20; tries++) { const a = r() * TAU, q = Math.sqrt(r()) * .9, x = Math.cos(a) * inner.rx * q, z = Math.sin(a) * inner.rz * q; if (Math.hypot(x - tb.x, z - tb.z) > minR) return [x, z]; } return null; };
    if (Lk.soil === "perlite") for (let i = 0; i < 42 * det; i++) { const s = spot(S.trunk.r0 * 2); if (!s) continue; const sz = .0026 + r() * .0026; bits.push([s[0], soil.heightAt(s[0], s[1]) + sz * .3, s[1], sz, r() < .8 ? "#ecebe6" : "#d8d2c6"]); }
    if (Lk.soil === "soilmoss") { const s = [inner.rx * .2, inner.rz * -.35]; bits.push([s[0], soil.heightAt(s[0], s[1]) + .006, s[1], .017, "#8d8a84"]);
      for (let i = 0; i < 10 * det; i++) { const p = spot(.02); if (p) bits.push([p[0], soil.heightAt(p[0], p[1]) + .001, p[1], .002 + r() * .0015, "#d9d4c8"]); } }
    if (Lk.soil === "aka" && !signature) for (let i = 0; i < 14 * det; i++) { const p = spot(.03); if (p) bits.push([p[0], soil.heightAt(p[0], p[1]) + .001, p[1], .003 + r() * .002, r() < .5 ? "#9a6a44" : "#7d5a3c"]); }
    if (bits.length) { const im = new THREE.InstancedMesh(PEBBLE(), bitsMat(), bits.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), e = new THREE.Euler();
      bits.forEach(([x, y, z, s, col], i) => { m4.compose(V(x, y, z), q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3)), V(s, s * (.7 + r() * .3), s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(col)); });
      im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = "bits"; grp.add(im); } }

  // istatistik
  let tris = 0, draws = 0; grp.traverse(o => { if (!o.isMesh) return; draws++; const g = o.geometry, tri = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += tri * (o.isInstancedMesh ? o.count : 1); });
  grp.userData.stats = { tris: Math.round(tris), draws, ms: +(performance.now() - t0).toFixed(1), cards: cards.length };
  grp.userData.bonsai = { species: Lk.id, signature: !!signature, bare, phase: ph };
  return grp;
}

/* yaprak/çiçek kartları: tek InstancedMesh, örnek başına atlas hücresi ve öbek normali */
function cardMesh(cards, mat, cols, tint, r, name, upB = .7) {
  const base = CARD(), g = new THREE.BufferGeometry(); g.setIndex(base.index.clone()); for (const k of ["position", "normal", "uv"]) g.setAttribute(k, base.attributes[k].clone());
  const n = cards.length, aN = new Float32Array(n * 3), aUv = new Float32Array(n * 2);
  const im = new THREE.InstancedMesh(g, mat, n), m4 = new THREE.Matrix4(), X = V(), Z = V(), c = new THREE.Color();
  cards.forEach((C, i) => {
    const Y = C.d; X.crossVectors(Y, C.f); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y).normalize();
    m4.makeBasis(X.clone().multiplyScalar(C.w), Y.clone().multiplyScalar(C.l), Z.clone().multiplyScalar(C.l)); m4.setPosition(C.p); im.setMatrixAt(i, m4);
    // öbek normali: yastık merkezinden dışarı, yukarıya meyilli
    const pd = C.pad; let nx = 0, ny = 1, nz = 0;
    if (pd) { const cx = C.p.x + Y.x * C.l * .5, cy = C.p.y + Y.y * C.l * .5, cz = C.p.z + Y.z * C.l * .5; nx = (cx - pd.c.x) / pd.rx; ny = (cy - pd.c.y) / pd.ry + upB; nz = (cz - pd.c.z) / pd.rz; }
    const l = Math.hypot(nx, ny, nz) || 1; aN[i * 3] = nx / l; aN[i * 3 + 1] = ny / l; aN[i * 3 + 2] = nz / l;
    aUv[i * 2] = (C.vi % 2) * .5; aUv[i * 2 + 1] = (1 - (C.vi >> 1)) * .5;
    c.copy(cols[r() * cols.length | 0]);
    if (C.ci >= 0) { const lit = pd ? clamp((C.p.y - pd.c.y) / pd.ry * .5 + .5, 0, 1) : .5; c.multiplyScalar(.8 + lit * .3 + (r() - .5) * .1); }
    if (tint) c.lerp(tint, .35);
    im.setColorAt(i, c);
  });
  g.setAttribute("aN", new THREE.InstancedBufferAttribute(aN, 3)); g.setAttribute("aUv", new THREE.InstancedBufferAttribute(aUv, 2));
  if (mat.userData.depth) im.customDepthMaterial = mat.userData.depth;
  im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.name = name;
  return im;
}
