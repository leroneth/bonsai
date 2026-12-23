/* 3D Bahçe — prototip (blockout).
   Kıvrılan bir taş yol; yol boyunca kaideler, her kaidede bir bonsai. Sola kaydırınca kamera bir sonraki kaideye süzülür.
   Bu dosya yalnızca 3D'yi bilir: veriyi, kartları ve kayıtları ana uygulama (index.html) verir.
   Şimdilik her şey kodla üretilmiş yer tutucu: gerçek bahçe Blender'dan GLB olarak gelince aynı yerlere oturur
   (kaide konumları, yol eğrisi ve kamera durakları bu dosyadaki ölçülerle aynı tutulacak).
   Birimler metre, Y yukarı. */
import * as THREE from "./three.min.js";
import { makeGround } from "./zemin.js";
import { fx } from "./havafx.js";
import { makeBonsai, lookDefaults } from "./bonsai.js";
export { lookDefaults };

/* ---------- küçük yardımcılar ---------- */
function rngOf(seed) { let a = typeof seed === "string" ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 1779033703) : seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0; for (let k = 0; k < 8; k++) { const dx = k & 1, dy = k >> 1 & 1, dz = k >> 2 & 1; r += hash3(xi + dx, yi + dy, zi + dz) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w); }
  return r;
}
const fbm3 = (x, y, z, o = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2.03; a *= .5; } return s; };
function displace(geo, amp, freq, seed = 0) {
  geo = geo.index ? geo.toNonIndexed() : geo; const p = geo.attributes.position; geo.computeVertexNormals(); const n = geo.attributes.normal;
  // aynı konumdaki köşeler aynı kayar (yüzeyde yırtık olmasın)
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = (fbm3(x * freq + seed, y * freq, z * freq) - .5) * 2 * amp;
    const l = Math.hypot(x, y * .6, z) || 1; p.setXYZ(i, x + x / l * d, y + (y / l) * d * .6, z + z / l * d); }
  geo.computeVertexNormals(); return geo;
}
function canvasTex(w, h, draw, repeat = 1, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function noiseCanvas(g, w, h, base, spread, scale, seed) {
  const img = g.createImageData(w, h); const [r0, g0, b0] = base;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // döşenebilir gürültü: kenarlar birleşsin
    const u = x / w, v = y / h, n = fbm3(Math.cos(u * 6.283) * scale + seed, Math.sin(u * 6.283) * scale, Math.cos(v * 6.283) * scale + Math.sin(v * 6.283) * scale * .7, 5);
    const k = 1 + (n - .5) * spread, i = (y * w + x) * 4; img.data[i] = r0 * k; img.data[i + 1] = g0 * k; img.data[i + 2] = b0 * k; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

/* ---------- çizgi film tarzı yardımcılar: yuvarlatılmış kutu, kavisli çatı, soğan tepelik, taş fener ---------- */
const ni = g => g.index ? g.toNonIndexed() : g;
function lathe(pts, segs, a0 = 0, al = Math.PI * 2) { // profil sırası ne olursa olsun yüzler dışa baksın
  let g = new THREE.LatheGeometry(pts, segs, a0, al); const p = g.attributes.position, n = g.attributes.normal; let k = 0;
  for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(k)) k = i;
  if (n.getY(k) < 0) { g.dispose(); g = new THREE.LatheGeometry(pts.slice().reverse(), segs, a0, al); } return g;
}
const V2 = a => a.map(([x, y]) => new THREE.Vector2(Math.max(x, .0001), y));
function rbox(w, h, d, r, seg = 2) {
  r = Math.min(r, w / 2 - .002, h / 2 - .002, d / 2 - .002);
  const iw = w - 2 * r, id = d - 2 * r, c = Math.min(iw, id) * .2, s = new THREE.Shape();
  s.moveTo(-iw / 2 + c, -id / 2); s.lineTo(iw / 2 - c, -id / 2); s.quadraticCurveTo(iw / 2, -id / 2, iw / 2, -id / 2 + c); s.lineTo(iw / 2, id / 2 - c); s.quadraticCurveTo(iw / 2, id / 2, iw / 2 - c, id / 2);
  s.lineTo(-iw / 2 + c, id / 2); s.quadraticCurveTo(-iw / 2, id / 2, -iw / 2, id / 2 - c); s.lineTo(-iw / 2, -id / 2 + c); s.quadraticCurveTo(-iw / 2, -id / 2, -iw / 2 + c, -id / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, h - 2 * r), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: seg, curveSegments: 3, steps: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, -(h - 2 * r) / 2, 0); g.clearGroups(); return g;
}
// dört yüzlü, içbükey inen, köşeleri hafif kalkık çatı (R: köşeye uzaklık)
function roofGeo(R, H, t, lift = .35) {
  const top = []; for (let i = 0; i <= 12; i++) { const u = i / 12; top.push([R * u, H * Math.pow(1 - u, 1.7) + t * .55 * Math.pow(u, 7)]); }
  const pts = V2([...top, [R * 1.01, t * .05], [R * .96, -t * .55], [R * .6, -t * .3], [R * .3, -t * .05], [0, 0]].reverse());
  const sides = []; for (let k = 0; k < 4; k++) sides.push(ni(new THREE.LatheGeometry(pts, 1, Math.PI / 4 + k * Math.PI / 2, Math.PI / 2)));
  const g = THREE.mergeGeometries(sides), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), rho = Math.hypot(x, z), c = Math.pow(Math.abs(Math.sin(2 * Math.atan2(z, x))), 3); p.setY(i, p.getY(i) + H * lift * c * Math.pow(rho / R, 4)); }
  g.computeVertexNormals(); return g;
}
const onionGeo = (r, h) => lathe(V2([[0, 0], [r * .42, 0], [r * .46, h * .12], [r * .4, h * .2], [r * .82, h * .36], [r, h * .55], [r * .8, h * .76], [r * .34, h * .92], [r * .08, h * .99], [0, h]]), 14);
// taş fener (kasuga tarzı, sevimli oranlar): S=1 iken ~1,77 m; taş, cam ve kar parçaları ayrı döner
function toroParts(S) {
  const st = [], gl = [], sn = [], P = (g, y) => { g = ni(g); g.scale(S, S, S); g.translate(0, y * S, 0); return g; };
  st.push(P(rbox(.62, .2, .62, .05), .1), P(rbox(.46, .08, .46, .03), .24), P(rbox(.26, .6, .26, .045), .58), P(rbox(.6, .14, .6, .045), .95));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) st.push(P(ni(rbox(.075, .3, .075, .018)).translate(x * .175, 0, z * .175), 1.17));
  st.push(P(rbox(.44, .045, .44, .015), 1.04), P(rbox(.44, .045, .44, .015), 1.3));
  gl.push(P(new THREE.BoxGeometry(.37, .23, .37), 1.17));
  st.push(P(roofGeo(.6, .22, .05), 1.33), P(rbox(.1, .05, .1, .015), 1.56), P(onionGeo(.085, .19), 1.58));
  sn.push(P(roofGeo(.55, .22, .03, .3), 1.36), P(frameGeo(.58, .58, .44, .44, .012), 1.02));
  return { st, gl, sn };
}
function frameGeo(ow, od, iw, id, h) { // kaide tablasının kenarındaki kar: ortası saksı için boş
  const s = new THREE.Shape(); s.moveTo(-ow / 2, -od / 2); s.lineTo(ow / 2, -od / 2); s.lineTo(ow / 2, od / 2); s.lineTo(-ow / 2, od / 2); s.lineTo(-ow / 2, -od / 2);
  const hole = new THREE.Path(); hole.moveTo(-iw / 2, -id / 2); hole.lineTo(-iw / 2, id / 2); hole.lineTo(iw / 2, id / 2); hole.lineTo(iw / 2, -id / 2); hole.lineTo(-iw / 2, -id / 2); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .01, bevelThickness: .008, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); g.clearGroups(); return g;
}
// yaprak yastığının dolgusu: üstü kubbe, altı basık yumuşak öbek
const BLOB = (() => { const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * .5); g.computeVertexNormals(); return g; })();

/* ---------- güneşin konumu (NOAA yaklaşımı) ---------- */
function sunPos(date, lat, lon) {
  const rad = Math.PI / 180, d = date / 864e5 + 2440587.5 - 2451545.0;
  const g = (357.529 + .98560028 * d) * rad, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - .00000036 * d) * rad, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, lst = (gmst * 15 + lon) * rad, ha = lst - ra;
  const el = Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * rad) - Math.sin(lat * rad) * Math.cos(ha));
  return { el, az }; // az: kuzeyden doğuya
}

/* ---------- yaprak kartları: öbek öbek yaprak çizilmiş saydam dokular (gerçek modele kadar ucuz ve inandırıcı) ---------- */
function leafCard(kind) {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); const r = rngOf(kind.length * 7 + 3);
    const leaf = (x, y, s, a, shade) => { g.save(); g.translate(x, y); g.rotate(a); const c = 150 + shade * 105 | 0; g.fillStyle = `rgb(${c},${c},${c})`;
      if (kind === "needle") { g.strokeStyle = g.fillStyle; g.lineWidth = 1.6; for (let k = 0; k < 9; k++) { const b = (k / 8 - .5) * 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(b) * s * 1.4, -Math.cos(b) * s * 1.4); g.stroke(); } }
      else if (kind === "maple") { g.beginPath(); for (let k = 0; k < 10; k++) { const b = k / 10 * 6.283, rr = k % 2 ? s * .45 : s; g.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); } g.closePath(); g.fill(); }
      else if (kind === "scale") { for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(0, -k * s * .35, s * .32, s * .4, 0, 0, 7); g.fill(); } }
      else { g.beginPath(); g.ellipse(0, 0, s * .42, s, 0, 0, 7); g.fill(); }
      g.restore(); };
    const n = kind === "needle" ? 26 : kind === "scale" ? 34 : 70;
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * w * .4, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * .9;
      leaf(x, y, (kind === "needle" ? 26 : kind === "scale" ? 22 : 15) * (.7 + r() * .5), r() * 6.283, clamp(.55 - (y / h - .5) * .9 + (r() - .5) * .4, 0, 1)); }
  }, 1);
}

/* ---------- malzemeler ---------- */
function materials(season) {
  const gravel = canvasTex(512, 512, (g, w, h) => {
    noiseCanvas(g, w, h, [232, 228, 219], .1, 3, 11); // açık, temiz çakıl
    const r = rngOf(5);
    for (let i = 0; i < 7000; i++) { const x = r() * w, y = r() * h, s = .6 + r() * 1.5, c = 205 + r() * 45 | 0;
      g.fillStyle = `rgba(70,62,52,.12)`; g.beginPath(); g.ellipse(x + .5, y + .7, s, s * .8, r() * 3, 0, 7); g.fill();
      g.fillStyle = `rgb(${c},${c - 3 - r() * 6 | 0},${c - 9 - r() * 8 | 0})`; g.beginPath(); g.ellipse(x, y, s, s * .78, r() * 3, 0, 7); g.fill(); }
  }, 26);
  const gravelN = canvasTex(256, 256, (g, w, h) => { noiseCanvas(g, w, h, [128, 128, 255], .3, 9, 3); }, 26, false);
  // granit: açık sıcak gri, ince benekli (çizgi film tarzı: düşük kontrast, temiz)
  const stoneMap = canvasTex(256, 256, (g, w, h) => { noiseCanvas(g, w, h, [212, 205, 192], .16, 4, 7);
    const r = rngOf(9); for (let i = 0; i < 1400; i++) { g.fillStyle = r() < .55 ? "rgba(92,84,74,.28)" : "rgba(255,252,244,.45)"; g.beginPath(); g.arc(r() * w, r() * h, .5 + r() * 1.3, 0, 7); g.fill(); } }, 1);
  const stepMap = canvasTex(256, 256, (g, w, h) => { noiseCanvas(g, w, h, [116, 106, 98], .22, 3, 13);
    const r = rngOf(19); for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? "rgba(40,34,30,.3)" : "rgba(190,180,168,.35)"; g.beginPath(); g.arc(r() * w, r() * h, .6 + r() * 1.6, 0, 7); g.fill(); } }, 1);
  // bambu: boğumlu (her karede bir boğum)
  const bambooTex = (base, node, hi) => canvasTex(64, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rngOf(base.length); for (let i = 0; i < 14; i++) { g.fillStyle = r() < .5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.05)"; g.fillRect(r() * w, 0, 1 + r() * 3, h); }
    const gr = g.createLinearGradient(0, h - 14, 0, h); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.18)"); g.fillStyle = gr; g.fillRect(0, h - 14, w, 14);
    g.fillStyle = node; g.fillRect(0, 0, w, 5); g.fillStyle = hi; g.fillRect(0, 5, w, 3); }, 1);
  const bamPole = bambooTex("#cdb27a", "#94773f", "#e6d4a2"), bamRail = bambooTex("#c8ab70", "#8d6f3a", "#e0cc96"), bamGreen = bambooTex("#86a04c", "#5a7232", "#b0c675");
  bamPole.repeat.set(1, 4); bamRail.repeat.set(1, 7); bamGreen.repeat.set(1, 6);
  // ahşap tezgâh: tahta şeritleri
  const plank = canvasTex(256, 128, (g, w, h) => { noiseCanvas(g, w, h, [150, 102, 66], .25, 3, 23); const r = rngOf(29);
    for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(70,40,20,${.08 + r() * .12})`; g.lineWidth = 1; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (r() - .5) * 6, w * .7, y + (r() - .5) * 6, w, y); g.stroke(); }
    g.fillStyle = "rgba(50,28,14,.55)"; for (let k = 1; k < 4; k++) g.fillRect(0, k * h / 4 - 1, w, 2); }, 1);
  // fener camı: 3×3 kâğıt bölmeli kafes; gündüz krem kâğıt, gece bölmeler yanar
  const grid = em => canvasTex(128, 128, (g, w, h) => { g.fillStyle = em ? "#000" : "#5a3d28"; g.fillRect(0, 0, w, h);
    const x0 = w * .15, x1 = w * .85, y0 = h * .1, y1 = h * .9, cw = (x1 - x0) / 3, ch = (y1 - y0) / 3, b = 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const gr = g.createLinearGradient(0, y0 + j * ch, 0, y0 + (j + 1) * ch); gr.addColorStop(0, em ? "#fff" : "#f8e9c6"); gr.addColorStop(1, em ? "#ffe2b0" : "#efd8a8"); g.fillStyle = gr; g.fillRect(x0 + i * cw + b, y0 + j * ch + b, cw - 2 * b, ch - 2 * b); } }, 1, !em);
  // tırmık izi: bir sırt (gölge + ışık), enine tekrar eder
  const ridge = canvasTex(32, 4, (g, w, h) => { const im = g.createImageData(w, h); for (let x = 0; x < w; x++) { const u = (x + .5) / w, sh = Math.exp(-Math.pow((u - .3) / .11, 2)), hl = Math.exp(-Math.pow((u - .66) / .12, 2));
      for (let y = 0; y < h; y++) { const i = (y * w + x) * 4, a = Math.max(sh * .42, hl * .6); im.data[i] = hl > sh ? 255 : 92; im.data[i + 1] = hl > sh ? 253 : 82; im.data[i + 2] = hl > sh ? 247 : 68; im.data[i + 3] = a * 255; } } g.putImageData(im, 0, 0); }, 1);
  const bark = canvasTex(64, 256, (g, w, h) => { noiseCanvas(g, w, h, [96, 78, 64], .7, 6, 21); for (let i = 0; i < 40; i++) { g.strokeStyle = "rgba(40,30,24,.35)"; g.beginPath(); const x = Math.random() * w; g.moveTo(x, 0); g.lineTo(x + (Math.random() - .5) * 8, h); g.stroke(); } }, 1);
  const mossA = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.7, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, w, h); const im = g.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { const x = (i / 4) % w, y = (i / 4) / w | 0; im.data[i + 3] *= clamp((fbm3(x / 18, y / 18, 3) - .44) * 9, 0, 1); } g.putImageData(im, 0, 0); }, 1, false);
  const rings = canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let r = 70; r < 250; r += 9) { g.strokeStyle = "rgba(255,252,244,.55)"; g.lineWidth = 2.2; g.beginPath(); g.arc(w / 2, h / 2 - 1.5, r, 0, 7); g.stroke(); g.strokeStyle = "rgba(60,52,40,.28)"; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h / 2 + 1.5, r, 0, 7); g.stroke(); }
    const gr = g.createRadialGradient(w / 2, h / 2, 200, w / 2, h / 2, 256); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,1)"); g.globalCompositeOperation = "destination-out"; g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 1);
  rings.wrapS = rings.wrapT = THREE.ClampToEdgeWrapping;
  return {
    gravel: new THREE.MeshStandardMaterial({ map: gravel, normalMap: gravelN, normalScale: new THREE.Vector2(.6, .6), roughness: .95 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneMap, color: 0xf2ede6, roughness: .9 }),
    stoneDark: new THREE.MeshStandardMaterial({ map: stoneMap, color: 0xd6cfc4, roughness: .9 }),
    step: new THREE.MeshStandardMaterial({ map: stepMap, vertexColors: true, roughness: .82 }),
    blob: new THREE.MeshStandardMaterial({ roughness: .88 }),
    mossSolid: new THREE.MeshStandardMaterial({ color: season === "winter" ? 0x84935e : 0x6f9a42, roughness: 1 }),
    plank: new THREE.MeshStandardMaterial({ map: plank, roughness: .7 }),
    pot: new THREE.MeshStandardMaterial({ color: 0xc0653c, roughness: .85 }),
    potSoil: new THREE.MeshStandardMaterial({ color: 0x4a3425, roughness: 1 }),
    lampGrid: grid(false), lampGlow: grid(true),
    rake: new THREE.MeshStandardMaterial({ map: ridge, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    bark: new THREE.MeshStandardMaterial({ map: bark, color: 0xd8c6b6, roughness: .95 }),
    barkDark: new THREE.MeshStandardMaterial({ map: bark, color: 0x7c6b60, roughness: .95 }),
    leaf: new THREE.MeshStandardMaterial({ roughness: .78, metalness: 0, vertexColors: false }),
    cards: Object.fromEntries(["broad", "maple", "needle", "scale"].map(k => [k, new THREE.MeshStandardMaterial({ map: leafCard(k), alphaTest: .45, side: THREE.DoubleSide, roughness: .8 })])),
    moss: new THREE.MeshStandardMaterial({ color: season === "winter" ? 0x8a9a62 : 0x76a246, alphaMap: mossA, transparent: true, opacity: .8, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
    rings: new THREE.MeshStandardMaterial({ map: rings, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }),
    bamboo: new THREE.MeshStandardMaterial({ map: bamGreen, roughness: .5 }),
    bambooDry: new THREE.MeshStandardMaterial({ map: bamPole, roughness: .62 }),
    bambooRail: new THREE.MeshStandardMaterial({ map: bamRail, roughness: .62 }),
    wood: new THREE.MeshStandardMaterial({ map: bark, color: 0xc9a988, roughness: .8 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: .9 }),
  };
}

/* ---------- konik, kıvrımlı dal (tapered tube) ---------- */
function taperTube(curve, r0, r1, segs = 10, radial = 7) {
  const pos = [], idx = [], uv = [], frames = curve.computeFrenetFrames(segs, false);
  for (let i = 0; i <= segs; i++) { const t = i / segs, p = curve.getPointAt(t), r = lerp(r0, r1, Math.pow(t, .8)), N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) { const a = j / radial * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(p.x + r * (c * N.x + s * B.x), p.y + r * (c * N.y + s * B.y), p.z + r * (c * N.z + s * B.z)); uv.push(j / radial, t * 3); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } // dış yüz dışa baksın
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- ağaç üretici: bonsai ve arka plan ağaçları aynı mantık, farklı ölçek ----------
   kind: "dec" yaprak döken, "con" iğne yapraklı yastıklar, "flw" çiçekli/meyveli, "evg" her dem yeşil
   look: { leaf:[renkler], bare, blossom:[renkler], berries } */
/* Bonsai stilleri: gövdenin yolu, dalların gövdedeki aralığı, sayısı, boyu ve yönü. Eğilme +x yönünde; ağacın önü sonra döndürülür. */
const P3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const STYLE = {
  chokkan: { nB: 8, t: [.24, .9], tip: .22, len: t => lerp(.56, .2, t), up: t => lerp(-.12, .22, t),
    trunk: (H, r) => [0, 1, 2, 3, 4, 5].map(i => P3((r() - .5) * H * .012 * i, H * .86 * i / 5, (r() - .5) * H * .012 * i)) },
  shakan: { nB: 6, t: [.32, .92], len: t => lerp(.5, .24, t), up: t => lerp(-.05, .3, t),
    trunk: (H, r) => [0, 1, 2, 3, 4, 5].map(i => { const s = i / 5; return P3(Math.sin(.5) * H * .82 * s + Math.sin(s * 3) * H * .03, Math.cos(.5) * H * .82 * s, (r() - .5) * H * .03 * s); }) },
  hankengai: { nB: 6, t: [.32, 1], len: t => lerp(.4, .26, t), up: () => .08,
    trunk: H => [[0, 0], [.04, .2], [.14, .34], [.3, .37], [.46, .27], [.6, .13], [.7, .03]].map(([x, y]) => P3(x * H, y * H, 0)),
    apex: (H, tp, tr, pads, o) => { pads.push({ c: P3(.22 * H, .45 * H, 0), rx: H * .2 * (o.padW || 1), ry: H * .1 * (o.padH || 1) }); pads.push({ c: tr.getPointAt(1).add(P3(.04 * H, 0, 0)), rx: H * .16, ry: H * .08 }); } },
  kengai: { nB: 9, t: [.28, 1], len: t => lerp(.34, .22, t), up: () => .04,
    trunk: (H, r, o) => { const X = Math.max(.8 * H, o.over || 0); return [[0, 0], [.05 * H, .15 * H], [.16 * H, .21 * H], [X * .58, .15 * H], [X * .9, -.02 * H], [X, -.34 * H], [X * .96, -.66 * H], [X * .9, -.94 * H]].map(([x, y]) => P3(x, y, 0)); },
    apex: (H, tp, tr, pads, o) => { pads.push({ c: P3(.12 * H, .38 * H, 0), rx: H * .18 * (o.padW || 1), ry: H * .09 * (o.padH || 1) }); pads.push({ c: tr.getPointAt(1).add(P3(0, -.03 * H, 0)), rx: H * .17, ry: H * .09 }); } },
  bunjin: { nB: 3, t: [.8, .97], tip: .4, len: () => .24, up: () => .05,
    trunk: (H, r) => [0, 1, 2, 3, 4, 5, 6].map(i => { const s = i / 6; return P3(Math.sin(s * 3.4) * H * .13, H * 1.02 * s, Math.sin(s * 2.1 + 1) * H * .05); }),
    apex: (H, tp, tr, pads) => pads.push({ c: tr.getPointAt(1).add(P3(0, H * .05, 0)), rx: H * .15, ry: H * .07 }) },
  hoki: { nB: 9, t: [.86, 1], tip: .5, len: () => .42, up: () => .75,
    trunk: H => [0, 1, 2, 3, 4].map(i => P3(0, H * .44 * i / 4, 0)),
    apex: (H, tp, tr, pads, o) => pads.push({ c: tr.getPointAt(1).add(P3(0, H * .5, 0)), rx: H * .34 * (o.padW || 1), ry: H * .17 * (o.padH || 1) }) }
};
function makeTree(seed, o, M) {
  const r = rngOf(seed), H = o.h, grp = new THREE.Group(), wood = [], ST = o.style && o.style !== "moyogi" ? STYLE[o.style] : null;
  // gövde: hafif kıvrımlı, yukarı doğru incelen (informal upright); başka bir stil seçildiyse o stilin gövdesi
  let tp = [new THREE.Vector3(0, 0, 0)];
  if (!ST) { let x = 0, z = 0, lean = (r() - .5) * .5;
    for (let i = 1; i <= 5; i++) { x += (r() - .5) * H * .18 + lean * H * .05; z += (r() - .5) * H * .12; tp.push(new THREE.Vector3(x, H * .78 * i / 5, z)); } }
  else tp = ST.trunk(H, r, o);
  const trunk = new THREE.CatmullRomCurve3(tp);
  wood.push(taperTube(trunk, o.r0, o.r0 * (ST?.tip ?? .28), ST ? 24 : 18, o.radial || 9));
  // kök tabanı (nebari): gövde dibinde birkaç kısa yayılan kök
  for (let k = 0; k < (o.roots ?? 4); k++) { const a = k / 4 * 6.28 + r(); const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, o.r0 * .6, 0), new THREE.Vector3(Math.cos(a) * o.r0 * 1.6, o.r0 * .2, Math.sin(a) * o.r0 * 1.6), new THREE.Vector3(Math.cos(a) * o.r0 * 2.6, -o.r0 * .1, Math.sin(a) * o.r0 * 2.6)]);
    wood.push(taperTube(c, o.r0 * .5, o.r0 * .12, 5, 6)); }
  const pads = [];
  const nB = ST?.nB || o.branches || 6, ga = 2.39996, [t0, t1] = ST?.t || [.3, .92];
  for (let i = 0; i < nB; i++) {
    const t = lerp(t0, t1, i / Math.max(1, nB - 1)), base = trunk.getPointAt(t), a = i * ga + r() * .6, len = H * (ST ? ST.len(t) : lerp(.5, .26, t)) * (o.spread || 1) * (.8 + r() * .4);
    const dir = new THREE.Vector3(Math.cos(a), (ST ? ST.up(t) : lerp(-.05, .35, t)) + (r() - .5) * .2, Math.sin(a)).normalize();
    const mid = base.clone().addScaledVector(dir, len * .5).add(new THREE.Vector3(0, -len * .08, 0)), tip = base.clone().addScaledVector(dir, len);
    wood.push(taperTube(new THREE.CatmullRomCurve3([base, mid, tip]), o.r0 * lerp(.45, .2, t), o.r0 * .06, 6, 6));
    pads.push({ c: tip.clone().add(new THREE.Vector3(0, len * .12, 0)), rx: len * .62 * (o.padW || 1), ry: len * .26 * (o.padH || 1), dir });
    if (o.twigs) for (let k = 0; k < o.twigs; k++) { // kışın çıplak ince dallar
      const tw = tip.clone().add(new THREE.Vector3((r() - .5) * len * .7, r() * len * .45, (r() - .5) * len * .7));
      wood.push(taperTube(new THREE.CatmullRomCurve3([mid.clone().lerp(tip, .6), tip.clone().lerp(tw, .5).add(new THREE.Vector3(0, len * .05, 0)), tw]), o.r0 * .05, o.r0 * .012, 4, 4)); }
  }
  if (ST?.apex) ST.apex(H, tp, trunk, pads, o); else pads.push({ c: trunk.getPointAt(1).add(new THREE.Vector3(0, H * .07, 0)), rx: H * .22 * (o.padW || 1), ry: H * .12 * (o.padH || 1) });
  const woodGeo = THREE.mergeGeometries(wood.map(g => g.index ? g : g)); const wm = new THREE.Mesh(woodGeo, o.dark ? M.barkDark : M.bark); wm.castShadow = wm.receiveShadow = true; grp.add(wm);
  // yaprak yastıkları: çok sayıda küçük yaprak öbeği, üstleri ışıklı altları koyu
  if (!o.bare) {
    const per = o.perPad || 160, n = pads.length * per, geo = new THREE.PlaneGeometry(2, 2);
    const im = new THREE.InstancedMesh(geo, M.cards[o.card || "broad"], n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color(), cols = o.leaf.map(c => new THREE.Color(c));
    let k = 0;
    for (const p of pads) for (let i = 0; i < per; i++) {
      // yastık: alttan düz, üstten kubbe
      let u, v, w; do { u = r() * 2 - 1; v = r() * 2 - 1; w = r() * 2 - 1; } while (u * u + v * v + w * w > 1);
      v = Math.abs(v) * (v > -.3 ? 1 : .3);
      const px = p.c.x + u * p.rx, py = p.c.y + v * p.ry, pz = p.c.z + w * p.rx;
      const s = o.leafS * (.6 + r() * .7); e.set(-Math.PI / 2 + (r() - .5) * 1.6, r() * 6.283, (r() - .5) * 1.2, "YXZ"); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(k, m4);
      col.copy(cols[r() * cols.length | 0]); const lit = v * .5 + (1 - Math.hypot(u, w)) * .15; col.offsetHSL(0, 0, (lit - .25) * .22 + (r() - .5) * .05);
      if (o.blossom && r() < .35) col.set(o.blossom[r() * o.blossom.length | 0]);
      im.setColorAt(k, col); k++;
    }
    im.count = k; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im);
    // yastık dolgusu: yaprakların altında yumuşak, dolgun bir öbek (çizgi film bulut-budama görünümü)
    // her yastık 4 öbekten bir bulut: ortada büyük, çevresinde üç küçük; ince yastıklar da kabarık dursun
    { const rb = rngOf(String(seed) + "b"), bm = new THREE.InstancedMesh(BLOB, M.blob, pads.length * 4), c0 = new THREE.Color(), v0 = new THREE.Vector3(); let j = 0;
      pads.forEach((p, i) => { const ry = Math.max(p.ry * .85, p.rx * .3), a0 = rb() * 6.28;
        for (let k = 0; k < 4; k++) { const a = a0 + k * 2.1, d = k ? p.rx * (.4 + rb() * .12) : 0, sx = k ? p.rx * (.34 + rb() * .12) : p.rx * .58, sy = k ? ry * (.7 + rb() * .2) : ry * .95;
          v0.set(p.c.x + Math.cos(a) * d, p.c.y + ry * (k ? .02 : .12), p.c.z + Math.sin(a) * d); m4.compose(v0, q.identity(), new THREE.Vector3(sx, sy, sx)); bm.setMatrixAt(j, m4);
          c0.copy(cols[(i + k) % cols.length]).offsetHSL(0, .06, k ? .07 : .04); bm.setColorAt(j++, c0); } });
      bm.castShadow = bm.receiveShadow = true; bm.computeBoundingSphere(); grp.add(bm); }
    if (o.berries) { const bn = pads.length * 14, bm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8461f, roughness: .35 }), bn); let j = 0;
      for (const p of pads) for (let i = 0; i < 14; i++) { const a = r() * 6.28; m4.compose(new THREE.Vector3(p.c.x + Math.cos(a) * p.rx * (.5 + r() * .5), p.c.y + r() * p.ry * .6, p.c.z + Math.sin(a) * p.rx * (.5 + r() * .5)), q.identity(), new THREE.Vector3(1, 1, 1).multiplyScalar(o.leafS * .28)); bm.setMatrixAt(j++, m4); }
      bm.castShadow = true;
      bm.computeBoundingSphere(); grp.add(bm); }
  }
  if (o.snow && !o.bare) { // yastıkların üstünde kar
    for (const p of pads) { const ry = Math.max(p.ry * .85, p.rx * .3), s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 6, 0, 6.283, 0, 1.2), M.snow); s.scale.set(p.rx * .76, ry * .5, p.rx * .76); s.position.copy(p.c).add(new THREE.Vector3(0, ry * .64, 0)); s.castShadow = true; grp.add(s); } }
  return grp;
}

/* ---------- bonsai: saksı + ağaç (gerçek tarama gelene kadar yer tutucu) ---------- */
function makeBonsaiOld(tree, sp, season, phase, M) { // eski yer tutucu (yedek)
  const g = new THREE.Group(), grp = sp?.group || "evg", id = sp?.id || "";
  const decid = grp === "dec" || /maple|trident|elm|zelkova|beech|hornbeam|larch|ginkgo|cherry|mume|crab|hawthorn|wisteria|pomegranate/.test(id);
  const bare = decid && grp !== "tro" && (phase === "dormant" || phase === "waking" || (phase == null && season === "winter"));
  const pal = { spring: ["#7fae4e", "#94c05a", "#6a9a44"], summer: ["#4f7f37", "#5e8f3f", "#456f31"], autumn: ["#c9502c", "#e0742f", "#b23a26", "#d99a35"], winter: ["#6f7d52"] };
  const leaf = grp === "con" ? ["#3f5f36", "#4c6d3e", "#35512f"] : decid ? pal[season] : ["#4f7a3a", "#5f8a44", "#43692f"];
  const lk = tree.look || {}, style = lk.style || "moyogi";
  // saksı: varsayılanı dikdörtgen, ayaklı; tür grubuna göre sırlı ya da sırsız. Görünümde başka şekil/renk seçildiyse o.
  const potCol = POTC[lk.pc]?.c ?? (grp === "con" ? 0x6a4b3a : grp === "flw" ? 0xd9d2c0 : decid ? 0x5d7a86 : 0x7b5a46);
  const potRough = POTC[lk.pc] ? POTC[lk.pc].r : grp === "con" ? .85 : .35, potShape = lk.pot || (style === "kengai" ? "deep" : style === "bunjin" ? "tray" : "rect");
  let soilY = .09;
  if (potShape !== "rect") { const pg = potGeo(potShape, potCol, potRough, season); g.add(pg.g); soilY = pg.top; }
  else {
  const shape = new THREE.Shape(), W = .3, D = .21, R = .025; shape.moveTo(-W / 2 + R, -D / 2); shape.lineTo(W / 2 - R, -D / 2); shape.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + R); shape.lineTo(W / 2, D / 2 - R); shape.quadraticCurveTo(W / 2, D / 2, W / 2 - R, D / 2); shape.lineTo(-W / 2 + R, D / 2); shape.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - R); shape.lineTo(-W / 2, -D / 2 + R); shape.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + R, -D / 2);
  const pot = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .075, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, steps: 1 }), new THREE.MeshStandardMaterial({ color: potCol, roughness: potRough }));
  pot.rotation.x = -Math.PI / 2; pot.position.y = .018; pot.castShadow = pot.receiveShadow = true; g.add(pot);
  for (const [fx, fz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.03, .018, .03), pot.material); f.position.set(fx * (W / 2 - .03), .009, fz * (D / 2 - .03)); g.add(f); }
  const soil = new THREE.Mesh(new THREE.BoxGeometry(W - .02, .006, D - .02), new THREE.MeshStandardMaterial({ color: season === "winter" ? 0x5a5040 : 0x4e5a35, roughness: 1 })); soil.position.y = .09; soil.receiveShadow = true; g.add(soil); }
  const big = grp === "tro" ? 1.1 : 1, H = lk.h ? lk.h / 100 : .44 * big;
  const card = grp === "con" ? (/juniper|hinoki|cryptomeria|thuja/.test(id) ? "scale" : "needle") : decid && /maple|trident/.test(id) ? "maple" : "broad";
  const t = makeTree(tree.id, { h: H, r0: .04 * (lk.k || 1) * (style === "bunjin" ? .6 : 1), style, over: .42, branches: grp === "con" ? 7 : 6, leaf, card, leafS: grp === "con" ? .03 : .026, perPad: bare ? 0 : 90, bare, twigs: bare ? 9 : 0,
    berries: /pyracantha|cotoneaster|crab|hawthorn/.test(id) && (season === "autumn" || season === "winter"), padH: grp === "con" ? .8 : 1.1, spread: grp === "con" ? 1.15 : 1, roots: 4 }, M);
  t.position.y = soilY; g.add(t);
  return g;
}
const POTC = { brown: { c: 0x6a4b3a, r: .85 }, grey: { c: 0x55575a, r: .8 }, blue: { c: 0x34536e, r: .32 }, cream: { c: 0xd9d2c0, r: .35 }, green: { c: 0x5c7a4c, r: .32 }, clay: { c: 0xa65a3c, r: .85 } };
// saksı şekilleri: oval, yuvarlak, derin (kaskad), sığ tepsi (edebi stil); üst kenar yüksekliği (toprak) döner
function potGeo(shape, col, rough, season) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: rough }), sm = new THREE.MeshStandardMaterial({ color: season === "winter" ? 0x5a5040 : 0x4e5a35, roughness: 1 });
  const add = (geo, y = 0) => { const x = new THREE.Mesh(geo, m); x.position.y = y; x.castShadow = x.receiveShadow = true; g.add(x); return x; };
  let top = .09, soil;
  if (shape === "oval" || shape === "round") { const rx = shape === "oval" ? .155 : .125, rz = shape === "oval" ? .11 : .125, h = shape === "oval" ? .07 : .085;
    const pot = add(lathe(V2([[0, .012], [.86, .012], [.92, .028], [1, h - .008], [1.03, h], [.95, h], [.93, h - .01], [0, h - .01]]), 40)); pot.scale.set(rx, 1, rz);
    for (const a of [0, 2.1, 4.2]) { const f = add(new THREE.CylinderGeometry(.014, .016, .014, 10), .007); f.position.x = Math.cos(a) * rx * .7; f.position.z = Math.sin(a) * rz * .7; }
    soil = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), sm); soil.scale.set(rx * .9, 1, rz * .9); top = h - .004; }
  else if (shape === "deep") { const w = .17;
    add(rbox(w, .19, w, .012), .095 + .012); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const f = add(new THREE.BoxGeometry(.026, .014, .026), .007); f.position.set(x * (w / 2 - .022), .007, z * (w / 2 - .022)); }
    soil = new THREE.Mesh(new THREE.PlaneGeometry(w - .02, w - .02).rotateX(-Math.PI / 2), sm); top = .2; }
  else { const rr = .16, h = .034; // sığ yuvarlak tepsi
    add(lathe(V2([[0, .006], [rr * .92, .006], [rr, h * .6], [rr * 1.02, h], [rr * .96, h], [rr * .94, h - .006], [0, h - .006]]), 40));
    soil = new THREE.Mesh(new THREE.CircleGeometry(rr * .92, 32).rotateX(-Math.PI / 2), sm); top = h - .002; }
  soil.position.y = top - .002; soil.receiveShadow = true; g.add(soil);
  return { g, top };
}

/* ---------- gerçekçi varlıklar: bahce/assets/*.glb (gece işi). Her biri bir kez yüklenir, sahneye kopyası konur. ---------- */
const ASSET_NAMES = ["kaide", "kaide_b", "fener_buyuk", "fener_kucuk", "fener_kucuk_b", "tas_1", "tas_2", "tas_3", "tas_4", "tas_5", "tas_6", "kaya_1", "kaya_2", "kaya_3", "kaya_4",
  "duvar", "duvar_kose", "cit", "ev", "sehpa", "tezgah", "sedir_1", "sedir_2", "cam_1", "cam_2", "akcaagac_1", "akcaagac_2", "cali_1", "cali_2", "egrelti"];
const ASSETS = {}; let assetsP = null;
function loadAssets() {
  return assetsP ||= (async () => { const L = await import("./models.js"), gl = new L.GLTFLoader(); gl.setMeshoptDecoder(L.MeshoptDecoder); let n = 0;
    await Promise.all(ASSET_NAMES.map(name => gl.loadAsync(new URL(`./assets/${name}.glb`, import.meta.url).href).then(g => { prepAsset(g.scene); ASSETS[name] = g.scene; n++; }).catch(() => {})));
    return n; })();
}
// GLB malzemelerini sahneye uydur: gölgeler, ışık camları, yaprak kartları
const LAMP_WINS = new Set(), SHOJIS = new Set(), LEAF_MATS = new Set();
function prepAsset(root) {
  root.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true;
    for (const m of [].concat(o.material)) { if (!m) continue; if (m.map) m.map.anisotropy = 4;
      const nm = (m.name || "").toLowerCase();
      if (nm.startsWith("lampwin")) { m.emissive = new THREE.Color(0xffb45a); m.emissiveMap = m.map; m.emissiveIntensity = 0; LAMP_WINS.add(m); o.castShadow = false; }
      else if (nm.startsWith("shoji")) { m.emissive = new THREE.Color(0xffc27a); m.emissiveMap = m.map; m.emissiveIntensity = 0; SHOJIS.add(m); }
      else if (nm.startsWith("leaf")) { m.alphaTest = Math.max(m.alphaTest || 0, .45); m.side = THREE.DoubleSide; m.userData.leaf = true; LEAF_MATS.add(m); }
      m.metalness = 0; } });
}
// kopya: geometri/malzeme paylaşılır (bellek), dönüşüm ayrı
const A = name => ASSETS[name] ? ASSETS[name].clone(true) : null;
// bir varlığın bütün meshlerini, verilen dönüşümlerle tek InstancedMesh grubuna çevir (taşlar, çimler, çit parçaları)
function instAsset(name, mats) {
  const src = typeof name === "string" ? ASSETS[name] : name; if (!src || !mats.length) return null; const g = new THREE.Group(); src.updateMatrixWorld(true);
  src.traverse(o => { if (!o.isMesh || !o.visible) return; const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length), local = o.matrixWorld.clone(), m = new THREE.Matrix4();
    mats.forEach((w, i) => im.setMatrixAt(i, m.multiplyMatrices(w, local))); im.castShadow = o.castShadow; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); });
  return g;
}

/* ---------- kendi taraması: GLB/GLTF (Polycam, Scaniverse) ya da USDZ (iPhone nesne tarama). Yükleyiciler yalnızca gerekince gelir. ---------- */
const modelCache = new Map();
export function loadModel(id, getBlob, ext) {
  if (!modelCache.has(id)) modelCache.set(id, (async () => {
    const blob = await getBlob(id); if (!blob) return null; const buf = await blob.arrayBuffer(), L = await import("./models.js");
    if (/usd/.test(ext)) return new L.USDLoader().parse(buf);
    const gl = new L.GLTFLoader(); gl.setMeshoptDecoder(L.MeshoptDecoder); return await new Promise((res, rej) => gl.parse(buf, "", g => res(g.scene), rej));
  })().catch(e => { modelCache.delete(id); throw e; }));
  return modelCache.get(id);
}
export function dropModel(id) { modelCache.delete(id); }
// taramayı kaideye oturt: dik çevir, ortala, tabanı sıfıra, toplam boyu (saksı dahil) santimetreye göre ölçekle
function fitModel(src, m) {
  const o = src.clone(true), g = new THREE.Group(), inner = new THREE.Group(); inner.add(o); g.add(inner);
  inner.rotation.x = [0, -Math.PI / 2, Math.PI / 2][m.up || 0]; inner.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(inner), sz = b.getSize(new THREE.Vector3()), k = (m.hcm || 45) / 100 / Math.max(1e-6, sz.y);
  inner.scale.setScalar(k); inner.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
  o.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; if (x.material) for (const mm of [].concat(x.material)) { if (mm.map) mm.map.colorSpace = THREE.SRGBColorSpace; } } });
  return g;
}

/* ---------- tezgâh: görünüm değiştirme ekranı. Ağaç döner tabla üstünde, sera ışığında bir çalışma tezgâhında. ---------- */
function workbench(M, glb) {
  if (glb && ASSETS.tezgah) { const g = new THREE.Group(), t = A("tezgah"); t.position.y = -.9; g.add(t); g.userData.glb = true;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshBasicMaterial({ color: 0xf3f2ec })); wall.position.set(0, 1.2, -2.6); g.add(wall);
    const fm = new THREE.MeshStandardMaterial({ color: 0x8f9696, roughness: .5, metalness: .3 });
    for (let i = -5; i <= 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.035, 5, .035), fm); b.position.set(i * .85, 1.2, -2.55); g.add(b); }
    for (const y of [.35, 1.25]) { const b = new THREE.Mesh(new THREE.BoxGeometry(10, .035, .035), fm); b.position.set(0, y, -2.55); g.add(b); }
    return g; }
  const g = new THREE.Group(), add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // tezgâh tablası ve önündeki kalın kuşak
  add(rbox(2.6, .06, 1.2, .012), M.plank, 0, -.03, -.18); add(rbox(2.6, .12, .06, .01), M.plank, 0, -.12, .4);
  // tel makaraları: bakır ve alüminyum
  const spool = (col, x, z, k = 1) => { const core = new THREE.MeshStandardMaterial({ color: col, metalness: .65, roughness: .38 }), rim = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: .6 });
    add(new THREE.CylinderGeometry(.034 * k, .034 * k, .046 * k, 24), core, x, .029 * k, z); add(new THREE.CylinderGeometry(.05 * k, .05 * k, .006, 24), rim, x, .003, z); add(new THREE.CylinderGeometry(.05 * k, .05 * k, .006, 24), rim, x, .055 * k, z); };
  spool(0xb87333, -.48, -.12); spool(0xc9ccd0, -.37, .04, .85); spool(0xb87333, -.58, .06, .7);
  // iç içe plastik saksı yığını
  const pp = new THREE.MeshStandardMaterial({ color: 0x2b2d2f, roughness: .55 });
  for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(.085, .065, .07, 24, 1, true), pp, .55 + i * .004, .035 + i * .018, -.42).material.side = THREE.DoubleSide;
  // budama makası: iki halka sap, kısa ağız
  const st = new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: .7, roughness: .35 }), sc = new THREE.Group(); sc.position.set(.36, .006, .2); sc.rotation.y = -.5; g.add(sc);
  for (const sgn of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.024, .006, 8, 20), st); h.rotation.x = Math.PI / 2; h.position.set(-.06, 0, sgn * .028); h.castShadow = true; sc.add(h);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.11, .006, .012), st); b.position.set(.02, 0, sgn * .01); b.rotation.y = sgn * .22; b.castShadow = true; sc.add(b); }
  // arka: sera duvarı (açık panel + ince profiller), sisle yumuşar
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshBasicMaterial({ color: 0xf3f2ec })); wall.position.set(0, 1.2, -2.6); g.add(wall);
  const fm = new THREE.MeshStandardMaterial({ color: 0x8f9696, roughness: .5, metalness: .3 });
  for (let i = -5; i <= 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.035, 5, .035), fm); b.position.set(i * .85, 1.2, -2.55); g.add(b); }
  for (const y of [.35, 1.25]) { const b = new THREE.Mesh(new THREE.BoxGeometry(10, .035, .035), fm); b.position.set(0, y, -2.55); g.add(b); }
  return g;
}
function turntable() { // döner tabla: ahşap disk, metal göbek
  const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: 0x9a6a44, roughness: .6 }), m = new THREE.MeshStandardMaterial({ color: 0x5c6066, metalness: .7, roughness: .35 });
  const d = new THREE.Mesh(lathe(V2([[0, 0], [.2, 0], [.205, .006], [.205, .016], [.2, .022], [0, .022]]), 48), w); d.position.y = -.022; d.castShadow = d.receiveShadow = true; g.add(d);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.15, .16, .013, 40), m); b.position.y = -.0285; b.receiveShadow = true; g.add(b); return g;
}
/* ---------- görünüm seçicisi için önizleme ---------- */
export function preview(host, getBlob) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement); renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .02, 20), root = new THREE.Group(); scene.add(root);
  // sera ışığı: yukarıdan yumuşak, önden hafif güneş
  scene.add(new THREE.HemisphereLight(0xf6f8ff, 0x9a8a72, 1.7)); const sun = new THREE.DirectionalLight(0xfff4e4, 2.2); sun.position.set(.9, 2.6, 1.2); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .2, far: 6 }); sun.shadow.bias = -.0005; sun.shadow.radius = 4; scene.add(sun);
  scene.fog = new THREE.Fog(0xf1f0ea, 2.2, 5.5); root.position.y = .035;
  let M = null, season = null, cur = null, ang = .6, run = true, drag = null, tok = 0, bench = null, stand = null;
  // kaskad tezgâhın altına sarkmasın: gerekirse ağacı ahşap bir stantla yükselt
  const lift = () => { root.position.y = .035; root.updateMatrixWorld(true); const lo = new THREE.Box3().setFromObject(cur).min.y, need = lo < .005 ? .02 - lo : 0;
    if (stand) { scene.remove(stand); stand = null; } root.position.y = .035 + need;
    if (need > 0) { stand = new THREE.Mesh(rbox(.3, need, .3, .012), M.plank); stand.position.y = need / 2; stand.castShadow = stand.receiveShadow = true; scene.add(stand); } };
  const size = () => { const w = host.clientWidth || 300, h = host.clientHeight || 260; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  function frame() { if (!run) return; if (drag == null) ang += .004; root.rotation.y = ang; renderer.render(scene, cam); requestAnimationFrame(frame); }
  const el = renderer.domElement;
  el.addEventListener("pointerdown", e => { drag = { x: e.clientX, a: ang }; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", e => { if (drag) ang = drag.a + (e.clientX - drag.x) * .012; });
  const up = () => { drag = null; }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  size(); new ResizeObserver(size).observe(host); frame();
  return {
    set(tree, sp, s, phase) { const my = ++tok; if (s !== season) { season = s; M = materials(s); if (bench) scene.remove(bench); bench = workbench(M); scene.add(bench);
        loadAssets().then(() => { if (!run || !ASSETS.tezgah || bench?.userData.glb) return; scene.remove(bench); bench = workbench(M, true); scene.add(bench); }).catch(() => {}); }
      if (cur) root.remove(cur); cur = new THREE.Group(); cur.add(turntable()); const bz = makeBonsai(tree, sp, season, phase, M); cur.add(bz); root.add(cur); lift();
      // kadraj: ağacın kutusuna göre
      const fit = () => { const b = new THREE.Box3().setFromObject(bz).union(new THREE.Box3(new THREE.Vector3(-.22, -.03, -.22), new THREE.Vector3(.22, .02, .22))), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * .5;
        const d = r / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.02; cam.position.set(c.x, c.y + d * .28, c.z + d * .96); cam.lookAt(c.x, c.y - r * .05, c.z); };
      fit();
      if (tree.model) loadModel(tree.model.id, getBlob, tree.model.ext).then(obj => { if (!obj || my !== tok) return; bz.clear(); bz.add(fitModel(obj, tree.model)); lift(); fit(); }).catch(() => { if (my === tok) host.dispatchEvent(new CustomEvent("modelerror")); }); },
    dispose() { run = false; renderer.dispose(); renderer.forceContextLoss(); el.remove(); }
  };
}

/* ---------- sahne ---------- */
export function mount(host, api) {
  let rf = rngOf(42), rCount = 0, rStatic = 0; const R = () => (rCount++, rf());
  const rReset = (skip = 0) => { rf = rngOf(42); rCount = 0; for (let i = 0; i < skip; i++) R(); };
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.3)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  host.appendChild(renderer.domElement); renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, .05, 400);
  let season = api.season(), M = materials(season);
  const world = new THREE.Group(); scene.add(world);

  /* yol: hafif S çizen bir taş basamak yolu */
  const pathPts = [[0, 5], [.5, 1.5], [1.9, -1.8], [3.3, -5], [3.4, -8.4], [2.1, -11.5], [.3, -14.3], [-.6, -17.6], [.3, -20.8], [2, -23.8], [3, -27], [2.2, -30.4], [.4, -33.4], [-1.2, -36.6], [-.6, -40]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const path = new THREE.CatmullRomCurve3(pathPts, false, "centripetal"); path.arcLengthDivisions = 2000; const PL = path.getLength();
  // yolun başından geriye uzatma: açılış kamerası girişin biraz gerisinde durabilsin
  const at = s => s < 0 ? path.getPointAt(0).addScaledVector(path.getTangentAt(0), s) : path.getPointAt(clamp(s / PL, 0, 1)), tan = s => path.getTangentAt(clamp(s / PL, 0, 1)), nrm = s => { const t = tan(s); return new THREE.Vector3(-t.z, 0, t.x); };

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const keyL = new THREE.DirectionalLight(0xfff6ea, 1.2); keyL.layers.set(1); scene.add(keyL, keyL.target);
  // kaide fenerleri: hepsi tek çizimde; gece bulunduğun kaidenin feneri ağacı sarı ışıkla aydınlatır
  const lampWin = new THREE.MeshStandardMaterial({ map: M.lampGrid, emissiveMap: M.lampGlow, emissive: 0xffb45a, emissiveIntensity: 0, roughness: .9 });
  const lampLights = Array.from({ length: 8 }, () => { const l = new THREE.PointLight(0xffb45a, 0, 4.5, 1.6); l.visible = false; l.layers.enable(1); scene.add(l); return l; });
  let lampN = 0;
  function placeLamps(list) { lampN = Math.min(list.length, lampLights.length); lampLights.forEach((l, i) => { if (i < lampN) l.position.copy(list[i]); }); applyLampLights(); }
  function applyLampLights() { const on = lanternLight && lanternLight.intensity > 0; lampLights.forEach((l, i) => { l.visible = on && i < lampN; l.intensity = on ? 2.2 : 0; }); }
  let stops = [], pedestals = [], dyn = new THREE.Group(); world.add(dyn);
  const SP0 = 3.4, SPD = 3.3, PLAT = 1.45, CLAT = .25, CBACK = 1.5; // ilk kaide, kaideler arası, kaide ve kamera yanal uzaklığı, kameranın kaideden geride durduğu mesafe (m)
  const SKY = { sun: new THREE.Vector3(), el: .5, cloud: 0, night: false };

  /* zemin ve sabit bahçe */
  // en yakın yol noktasına göre yan: -1 sol (duvar), +1 sağ (çit)
  function sideOf(v) { let best = 1e9, bs = 0; for (let s = 0; s <= PL; s += .5) { const p = at(s), d = (p.x - v.x) ** 2 + (p.z - v.z) ** 2; if (d < best) { best = d; bs = s; } }
    const p = at(bs), n = nrm(bs); return Math.sign((v.x - p.x) * n.x + (v.z - p.z) * n.z) || 1; }
  // arka plan: duvarın ardında sedirler ve çamlar, çitin ardında bambunun arasında akçaağaçlar; duvar dibinde kayalar (yerleri serbest)
  function seasonLeaves(root, maple) { if (!maple) return; const tint = { spring: 0x9cc25a, summer: null, autumn: [0xc8452a, 0xdc6a2c, 0xe39a34][(root.id || 0) % 3], winter: null }[season]; // yaprak dokusu gri, renk malzemeden
    root.traverse(o => { if (!o.isMesh) return; const ms = [].concat(o.material); if (!ms.some(m => m?.userData?.leaf)) return;
      if (season === "winter") { o.visible = false; return; } if (tint == null) return; o.material = ms.map(m => { if (!m.userData.leaf) return m; const c = m.clone(); c.color.set(tint); return c; }); if (o.material.length === 1) o.material = o.material[0]; }); }
  function bgTrees() { const rb = rngOf(321), ms = {}; bgLeafSpots = []; const put = (name, q, ry, k) => { if (!ASSETS[name]) return; if (name.startsWith("akcaagac")) bgLeafSpots.push({ x: q.x, z: q.z, r: 2.6 * k }); (ms[name] ||= []).push(new THREE.Matrix4().compose(q, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(k, k, k))); };
    const P = (s, side, off) => { const sc = clamp(s, 0, PL), p = at(sc), n = nrm(sc), tg = tan(sc), q = new THREE.Vector3(p.x + n.x * side * off, 0, p.z + n.z * side * off); if (s > PL) q.addScaledVector(tg, s - PL); if (s < 0) q.addScaledVector(tg, s); return q; };
    for (let s = -4; s < PL + 9; s += 3.2 + rb() * 2.6) { const big = rb() < .72; put(big ? (rb() < .5 ? "sedir_1" : "sedir_2") : (rb() < .5 ? "cam_1" : "cam_2"), P(s, -1, big ? 6.4 + rb() * 3.5 : 5.5 + rb() * .8), rb() * 6, big ? .85 + rb() * .35 : .9 + rb() * .3); }
    for (let s = 1; s < PL + 6; s += 6 + rb() * 5) put(rb() < .5 ? "akcaagac_1" : "akcaagac_2", P(s, 1, 5.6 + rb() * 2.2), rb() * 6, .85 + rb() * .3);
    for (let s = 0; s < PL + 2; s += 3.5 + rb() * 4) put("kaya_" + (1 + (rb() * 4 | 0)), P(s, -1, 4.1 + rb() * .25), rb() * 6, .8 + rb() * .5);
    for (let s = 2; s < PL; s += 6 + rb() * 6) put("kaya_" + (1 + (rb() * 4 | 0)), P(s, 1, 4.05 + rb() * .2), rb() * 6, .6 + rb() * .4);
    for (let s = -1; s < PL + 2; s += 4 + rb() * 4) put(rb() < .5 ? "cali_1" : "cali_2", P(s, rb() < .5 ? -1 : 1, 3.7 + rb() * .4), rb() * 6, .8 + rb() * .5);
    for (const [name, list] of Object.entries(ms)) { let src = name; if (name.startsWith("akcaagac")) { src = A(name); seasonLeaves(src, true); }
      const g = instAsset(src, list); if (g) world.add(g); } }
  function buildStatic() { rReset(0);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), M.gravel); ground.visible = false; // yeni zemin buildStops'ta (zemin.js) ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
    // basamak taşları (tobi-ishi): yol boyunca, hafif sağa sola
    // yuvarlak kenarlı, üstü düz, koyu taşlar; üst yüz açık, yanlar koyu (konum ve boyutlar eskisiyle aynı sırayla üretilir)
    snowS = []; const stones = [], snowSt = [], rs = rngOf(77), GA = !!ASSETS.tas_1, tasM = [[], [], [], [], [], []]; let ti = 0;
    for (let s = .3; s < PL; s += .62) { const p = at(s), n = nrm(s), off = Math.sin(s * 2.1) * .12, rr = .24 + R() * .06, sz = .82 + R() * .2, ry = R() * 3;
      if (GA) { const k = rr / .27, m = new THREE.Matrix4().compose(new THREE.Vector3(p.x + n.x * off, 0, p.z + n.z * off), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(k, 1, k * sz));
        tasM[(ti++ * 7 + 3) % 6].push(m); rs(); rs(); rs(); rs(); continue; }
      const g = displace(lathe(V2([[0, -.03], [rr + .012, -.03], [rr, .05], [rr - .02, .074], [rr - .06, .085], [0, .085]]), 24), .018, 4, s);
      g.scale(1, 1, sz); g.rotateY(ry); g.translate(p.x + n.x * off, -.005, p.z + n.z * off);
      const pp = g.attributes.position, cc = new Float32Array(pp.count * 3); for (let i = 0; i < pp.count; i++) { const k = .62 + .38 * clamp((pp.getY(i) - .03) / .045, 0, 1); cc[i * 3] = cc[i * 3 + 1] = cc[i * 3 + 2] = k; }
      g.setAttribute("color", new THREE.BufferAttribute(cc, 3)); stones.push(g);
      if (rs() < .75) { const sg = ni(lathe(V2([[0, .014], [rr * .5, .012], [rr * .66, .004], [rr * .7, 0]]), 16)); sg.scale(1, 1, sz * (.7 + rs() * .3)); sg.rotateY(rs() * 6); sg.translate(p.x + n.x * off + (rs() - .5) * .06, .081, p.z + n.z * off + (rs() - .5) * .06); snowSt.push(sg); } }
    if (GA) tasM.forEach((ms, k) => { const g = instAsset("tas_" + (k + 1), ms) || (ms.length && instAsset("tas_1", ms)); if (g) world.add(g); });
    else { const sm = new THREE.Mesh(THREE.mergeGeometries(stones), M.step); sm.receiveShadow = true; sm.castShadow = true; world.add(sm);
      const ss = new THREE.Mesh(THREE.mergeGeometries(snowSt), M.snow); ss.receiveShadow = true; snowS.push(ss); world.add(ss); }
    // yolun iki yanında yosun şeritleri
    const mg = []; for (let s = 0; s < PL; s += .9) for (const side of [-1, 1]) { const p = at(s), n = nrm(s); const g = new THREE.PlaneGeometry(.9 + R() * .7, .6 + R() * .5); g.rotateZ(R() * 3); g.rotateX(-Math.PI / 2); g.translate(p.x + n.x * side * (.62 + R() * .3), .004 + mg.length * .00002, p.z + n.z * side * (.62 + R() * .3)); mg.push(g); }
    mg.forEach(g => g.dispose()); // eski yosun şeritleri yerine zemin.js'deki yosun çimi (R çağrıları aynı kaldı)
    // bambu çit (takegaki): yolun iki yanında, ağaçların arkasında
    const poles = [], rails = [];
    for (const side of [-1, 1]) { let prev = null;
      for (let s = -2; s < PL + 2; s += .16) { const p = at(clamp(s, 0, PL)), n = nrm(clamp(s, 0, PL)), off = 4.6 + Math.sin(s * .3) * .4; const q = new THREE.Vector3(p.x + n.x * side * off, 0, p.z + n.z * side * off);
        const h = 1.65 + (R() - .5) * .06; const g = new THREE.CylinderGeometry(.028, .03, h, 7); g.translate(q.x, h / 2, q.z); poles.push(g);
        if (prev && Math.round(s / .16) % 3 === 0) for (const y of [.4, 1.0, 1.45]) { const d = q.clone().sub(prev), L = d.length(); const rg = new THREE.CylinderGeometry(.022, .022, L * 3.1, 6); rg.rotateZ(Math.PI / 2); rg.rotateY(-Math.atan2(d.z, d.x)); rg.translate((q.x + prev.x) / 2, y, (q.z + prev.z) / 2); rails.push(rg); }
        if (Math.round(s / .16) % 3 === 0) prev = q; } }
    const WALL = !!(ASSETS.duvar && ASSETS.cit); // yeni sınır: yolun solunda (-1) sıvalı duvar, sağında (+1) bambu çit
    if (!WALL) { const fence = new THREE.Mesh(THREE.mergeGeometries(poles), M.bambooDry); fence.castShadow = fence.receiveShadow = true; world.add(fence);
      const rail = new THREE.Mesh(THREE.mergeGeometries(rails), M.bambooRail); rail.castShadow = true; world.add(rail); }
    else { const seg = (name, side, step, off) => { const ms = [];
        for (let s = -3; s < PL + 3; s += step) { const sc = clamp(s, 0, PL), p = at(sc), n = nrm(sc), tg = tan(sc), q = new THREE.Vector3(p.x + n.x * side * off, 0, p.z + n.z * side * off);
          if (s < 0 || s > PL) q.addScaledVector(tg, s < 0 ? s : s - PL);
          const f = n.clone().multiplyScalar(-side); ms.push(new THREE.Matrix4().compose(q, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(f.x, f.z), 0)), new THREE.Vector3(1, 1, 1))); }
        return instAsset(name, ms); };
      const w = seg("duvar", -1, 2.92, 4.6), c = seg("cit", 1, 1.95, 4.6); if (w) { w.position.y = .02; world.add(w); } if (c) { c.position.y = .02; world.add(c); }
      if (ASSETS.duvar_kose) { const p = at(0), n = nrm(0), tg = tan(0), k = A("duvar_kose"); k.position.set(p.x - n.x * 4.6, .02, p.z - n.z * 4.6).addScaledVector(tg, -3 - 1.5); k.rotation.y = Math.atan2(n.x, n.z); world.add(k); } }
    // çitin arkasında bambu korusu; yolun son 11 m'si açık kalır, ilerideki ev görünsün
    const bn = 420, bam = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .045, 1, 6), M.bamboo, bn), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < bn; i++) { const s = R() * (PL - 11), side = R() < .5 ? -1 : 1, p = at(s), n = nrm(s), off = 5.2 + R() * 4, h = 5 + R() * 4; e.set((R() - .5) * .12, 0, (R() - .5) * .12); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(p.x + n.x * side * off, h / 2, p.z + n.z * side * off), q, new THREE.Vector3(1, h, 1)); bam.setMatrixAt(i, m4); }
    if (WALL) for (let i = 0; i < bn; i++) { bam.getMatrixAt(i, m4); const v = new THREE.Vector3().setFromMatrixPosition(m4); if (sideOf(v) < 0) { m4.makeScale(0, 0, 0); bam.setMatrixAt(i, m4); } }
    bam.computeBoundingSphere(); bam.castShadow = true; world.add(bam);
    const bl = 500, bleaves = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8).scale(1, 1.7, 1), new THREE.MeshStandardMaterial({ roughness: .85 }), bl), rlc = rngOf(91), lc = new THREE.Color();
    for (let i = 0; i < bl; i++) { const s = R() * (PL - 11), side = R() < .5 ? -1 : 1, p = at(s), n = nrm(s), off = 5.2 + R() * 4.5, y = 3.5 + R() * 5;
      m4.compose(new THREE.Vector3(p.x + n.x * side * off, y, p.z + n.z * side * off), q.identity(), new THREE.Vector3(.5 + R() * .6, .25 + R() * .2, .5 + R() * .6)); bleaves.setMatrixAt(i, m4);
      lc.setHSL(.23 + rlc() * .05, .45 + rlc() * .12, .42 + rlc() * .12); bleaves.setColorAt(i, lc); }
    if (WALL) for (let i = 0; i < bl; i++) { bleaves.getMatrixAt(i, m4); const v = new THREE.Vector3().setFromMatrixPosition(m4); if (sideOf(v) < 0) { m4.makeScale(0, 0, 0); bleaves.setMatrixAt(i, m4); } }
    bleaves.computeBoundingSphere(); world.add(bleaves);
    if (WALL) bgTrees();
    // girişte taş fener
    // ev yolun bittiği yerin ilerisinde, girişten bakınca çitlerin arasındaki koridorun ucunda görünecek kadar sağda
    house = ASSETS.ev ? new THREE.Group().add(A("ev")) : makeHouse(); { const pe = at(PL), te = tan(PL), ne = nrm(PL); house.position.copy(pe).addScaledVector(te, 8).addScaledVector(ne, HOUSE_SIDE); house.rotation.y = Math.atan2(-te.x, -te.z) - .25; house.scale.setScalar(ASSETS.ev ? 1 : 1.25); world.add(house); }
    lantern = makeLantern(); const lp = at(1.2), ln = nrm(1.2); lantern.position.set(lp.x - ln.x * 1.3, 0, lp.z - ln.z * 1.3); world.add(lantern);
    if (ASSETS.fener_buyuk) { const f = A("fener_buyuk"); for (const c of [...lantern.children]) if (!c.isLight) lantern.remove(c); lantern.add(f); f.rotation.y = Math.atan2(ln.x, ln.z) + .5;
      lantern.userData.win = { material: { set emissiveIntensity(v) {} } }; }
    rStatic = rCount;
  }
  let lantern, lanternLight, house, snowS = [], snowD = [], ground = null, bgLeafSpots = []; const HOUSE_SIDE = 2;
  const showSnow = () => { for (const m of snowS.concat(snowD)) m.visible = false; }; // eski elle yapılmış kar örtüleri: artık kar gölgelendiriciyle birikiyor
  // bütün sahne malzemelerine kar/ıslaklık yaması (zaten yamalı olan atlanır)
  const patchAll = () => fx.patchScene(world, (o, m) => { const n = (m.name || "").toLowerCase();
    return n.startsWith("leaf") || m.userData?.leaf || m === M.blob || m === M.cards?.maple || m.alphaTest > 0 ? { foliage: true } : n.startsWith("lampwin") || n.startsWith("shoji") || m === lampWin ? { stick: .3, porous: .3 } : {}; });
  // saçak altı ve ağaç altı: yukarıdan derinlik haritası (kar varken, sahne değişince bir kez)
  let shadowDue = false; const snowShadowLater = () => { shadowDue = true; kick?.(); };
  function snowShadowNow() { if (!shadowDue || insp || !(fx.uniforms.uSnow.value > .002 || wst.snow > .002)) return; shadowDue = false;
    const b = new THREE.Box3(); for (let s = -4; s <= PL + 4; s += 1) b.expandByPoint(at(s)); b.expandByVector(new THREE.Vector3(5.5, 0, 5.5)); b.min.y = -.1; b.max.y = 6;
    fx.renderSnowShadow(renderer, scene, b); }
  /* hava birikimi: kar yağdıkça yavaşça birikir, ısınınca erir; yağmurda ıslanır, sonra yavaşça kurur. Durum telefonda saklanır.
     Hava denemesi açıkken gerçek durum değişmez; seçilen havanın sonucu birkaç saniyede görünür. */
  const WKEY = "bonsai.bahceHava";
  let wst = (() => { try { return JSON.parse(localStorage.getItem(WKEY) || "null"); } catch (e) { return null; } })() || fx.initState(api.weather() || {});
  fx.catchUp(wst, Date.now(), api.weather() || {}); let hwMove = true, testSt = null;
  const saveW = () => { try { localStorage.setItem(WKEY, JSON.stringify(wst)); } catch (e) {} };
  function weatherTarget() { if (!api.wtest?.()) { testSt = null; return wst; } const c = (api.weather() || {}).weather_code ?? 0;
    const snow = c === 75 || c === 86 ? .8 : c === 73 ? .5 : c === 85 ? .4 : c === 71 ? .28 : c === 77 ? .18 : 0, wet = (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95 ? .85 : 0;
    return testSt = { snow, wet }; }
  /* Yolun sonunda, sisin içinde eski bir Japon evi (minka): taş temel, yükseltilmiş döşeme, engawa, şoji cephe, kalın saz kırma çatı.
     45–50 m uzakta durduğu için az poligon; ayrıntıyı sis ve siluet taşır. */
  function makeHouse() {
    const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const plaster = new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: .95 }), dark = new THREE.MeshStandardMaterial({ map: M.wood.map, color: 0x4a3426, roughness: .8 });
    const shojiT = canvasTex(256, 128, (c, w, h) => { c.fillStyle = "#efe6d2"; c.fillRect(0, 0, w, h); c.strokeStyle = "#3b2a1f"; c.lineWidth = 3;
      for (let x = 0; x <= w; x += w / 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += h / 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.lineWidth = 7; for (let x = 0; x <= w; x += w / 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }, 1);
    const shoji = new THREE.MeshStandardMaterial({ map: shojiT, emissiveMap: shojiT, roughness: .9, emissive: 0xffb062, emissiveIntensity: 0 }); g.userData.shoji = shoji;
    const thatch = new THREE.MeshStandardMaterial({ color: season === "winter" ? 0xcfd2d4 : 0x6f604a, roughness: 1, side: THREE.DoubleSide });
    add(new THREE.BoxGeometry(9.6, .4, 6.6), M.stone, 0, .2, 0);
    add(new THREE.BoxGeometry(9, .12, 6), M.wood, 0, .56, 0);
    add(new THREE.BoxGeometry(8.6, 2.3, 5.6), plaster, 0, 1.77, 0);
    const sh = add(new THREE.PlaneGeometry(8.4, 1.95), shoji, 0, 1.6, 2.81); sh.castShadow = false;
    for (let i = 0; i <= 5; i++) { const x = -4.3 + i * 1.72; for (const z of [-2.82, 2.84]) add(new THREE.BoxGeometry(.16, 2.4, .16), dark, x, 1.82, z); }
    add(new THREE.BoxGeometry(8.9, .22, .22), dark, 0, 2.86, 2.86); add(new THREE.BoxGeometry(8.9, .14, .18), dark, 0, .74, 2.86);
    add(new THREE.BoxGeometry(9, .08, 1.1), M.wood, 0, .58, 3.4); add(new THREE.BoxGeometry(1.4, .2, .6), M.stoneDark, 0, .12, 4.1);
    for (const x of [-4.4, 4.4]) add(new THREE.BoxGeometry(.14, 2.5, .14), dark, x, 1.83, 3.9);
    // kırma (yosemune) saz çatı: saçak 3,0 m'de, mahya 6,2 m'de; kalınlık için iki kat
    const roof = (W, D, L, h, y) => { const a = [-W / 2, 0, D / 2], b = [W / 2, 0, D / 2], c = [W / 2, 0, -D / 2], d = [-W / 2, 0, -D / 2], r1 = [-L / 2, h, 0], r2 = [L / 2, h, 0];
      const tri = [a, b, r2, a, r2, r1, c, d, r1, c, r1, r2, b, c, r2, d, a, r1].flat(); const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3)); geo.computeVertexNormals(); geo.translate(0, y, 0); return geo; };
    add(roof(11.4, 8.4, 4.2, 3.2, 3.0), thatch, 0, 0, 0); add(roof(11.2, 8.2, 4.2, 3.1, 2.72), thatch, 0, 0, 0);
    add(new THREE.BoxGeometry(4.8, .34, .5), dark, 0, 6.24, 0);
    for (const x of [-2.4, 2.4]) { const gb = add(new THREE.BoxGeometry(.08, .9, 1.4), dark, x, 5.75, 0); gb.castShadow = false; }
    return g;
  }
  function makeLantern() { // girişteki büyük taş fener: kaide fenerleriyle aynı biçim, daha büyük
    const g = new THREE.Group(), P = toroParts(.82), st = new THREE.Mesh(THREE.mergeGeometries(P.st), M.stone); st.castShadow = st.receiveShadow = true; g.add(st);
    const win = new THREE.Mesh(THREE.mergeGeometries(P.gl), new THREE.MeshStandardMaterial({ map: M.lampGrid, emissiveMap: M.lampGlow, emissive: 0xffb45a, emissiveIntensity: 0, roughness: .9 })); g.add(win); g.userData.win = win;
    const sn = new THREE.Mesh(THREE.mergeGeometries(P.sn), M.snow); sn.castShadow = true; g.add(sn); snowS.push(sn);
    lanternLight = new THREE.PointLight(0xffb45a, 0, 6, 2); lanternLight.position.y = .97; g.add(lanternLight);
    return g;
  }

  /* Tırmık izi: yolun iki yanında yola paralel sırtlar, kaide/fener/tezgâh çevresinde iç içe halkalar.
     Sırtın kendisi küçük, tekrar eden bir dokuda; şeritler köşe saydamlığıyla halkaların içinde kesilir (yakından da keskin). */
  function rakeMesh(zones) {
    const SPc = .09, D0 = .66, D1 = 4.3, NC = Math.round((D1 - D0) / SPc), S0 = -7, S1 = PL + .5, NS = Math.ceil((S1 - S0) / .1), P = [], C = [], U = [], I = [];
    const alpha = (x, z, own) => { let a = 1; for (const zn of zones) { if (zn === own || (own && zn.R >= own.R)) continue; a = Math.min(a, clamp((Math.hypot(x - zn.c.x, z - zn.c.z) - zn.R) / .06, 0, 1)); } return a; };
    const quads = (base, rows, cols) => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = base + i * (cols + 1) + j, b = a + cols + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } };
    for (const side of [-1, 1]) { const base = P.length / 3;
      for (let i = 0; i <= NS; i++) { const s = S0 + i * (S1 - S0) / NS, p = at(s), n = nrm(s);
        for (let j = 0; j <= NC; j++) { const d = D0 + j * SPc, x = p.x + n.x * side * d, z = p.z + n.z * side * d; P.push(x, 0, z); U.push(j, 0); C.push(1, 1, 1, alpha(x, z, null) * clamp((D1 - d) / .4, 0, 1) * clamp((d - D0) / .05 + .2, 0, 1)); } }
      quads(base, NS, NC); }
    for (const zn of zones) { const nr = Math.max(1, Math.round((zn.R - zn.r0) / SPc)), na = 64, base = P.length / 3;
      for (let i = 0; i <= nr; i++) { const rho = zn.r0 + i * (zn.R - zn.r0) / nr;
        for (let k = 0; k <= na; k++) { const t = k / na * 6.2832, x = zn.c.x + Math.cos(t) * rho, z = zn.c.z + Math.sin(t) * rho; P.push(x, 0, z); U.push(i * (zn.R - zn.r0) / nr / SPc, 0); C.push(1, 1, 1, alpha(x, z, zn)); } }
      quads(base, nr, na); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const m = new THREE.Mesh(g, M.rake); m.position.y = .0025; m.receiveShadow = true; m.renderOrder = 1; return m;
  }
  /* duraklar: 0 giriş, sonra her ağaç bir kaide, en sonda çelik sehpası */
  let buildTok = 0;
  function buildStops(list) { buildTok++; rReset(rStatic);
    world.remove(dyn); dyn.traverse(o => { if (o.geometry) o.geometry.dispose(); }); dyn = new THREE.Group(); world.add(dyn);
    stops = []; pedestals = []; bench = null; snowD = []; const lampStone = [], lampGlass = [], lampSnow = [], lampPos = [], zones = [];
    const lampM = [[], []];
    const addLamp = (lamp, tw, a) => { if (ASSETS.fener_kucuk) { lampM[0].push(new THREE.Matrix4().compose(lamp.clone().setY(0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), new THREE.Vector3(1, 1, 1))); zones.push({ c: lamp.clone(), r0: .13, R: .42 }); lampPos.push(lamp.clone().lerp(tw, .35).setY(1.0)); return; }
      const put = g0 => { g0.rotateY(a); g0.translate(lamp.x, 0, lamp.z); return g0; }, P = toroParts(.33);
      lampStone.push(...P.st.map(put)); lampGlass.push(...P.gl.map(put)); lampSnow.push(...P.sn.map(put)); zones.push({ c: lamp.clone(), r0: .13, R: .42 });
      lampPos.push(lamp.clone().lerp(tw, .35).setY(1.0)); }; // ışık fenerin biraz üstünde, ağaca doğru
    const cut = list.find(x => x.kind === "c"); list = list.filter(x => x.kind !== "c");
    // kamera yolun ortasında yürür; her durakta yolun öbür yanına hafifçe çekilip kaideye döner
    // açılış: girişin 4,6 m gerisinden, ilk iki kaidenin ortasına bakan geniş bakış (dar dikey ekranda ikisi de görünsün)
    stops.push({ kind: "in", s: -4.6, lat: 0, y: 1.9, look: at(SP0 + 3.5).setY(.7) });
    // önce bütün kamera noktaları: arka plan ağaçları hiçbir kameranın dibine düşmesin
    const camAt = i => { const s = SP0 + i * SPD - CBACK, side = i % 2 ? 1 : -1; return at(s).addScaledVector(nrm(s), -side * CLAT); };
    const BS = 2.3, BLAT = 1.45, bCamS = BS - 1.35; // çelik sehpası: girişin sağında, ilk kaidenin önünde
    const cams = list.map((_, i) => camAt(i)).concat([at(0), at(bCamS).addScaledVector(nrm(bCamS), -.3)]);
    const clear = q => cams.every(c => Math.hypot(c.x - q.x, c.z - q.z) > 2.2);
    list.forEach((it, i) => {
      // kaideler yolun bir solunda bir sağında (ilk ağaç solda)
      const s = SP0 + i * SPD, side = i % 2 ? 1 : -1, p = at(s), n = nrm(s), tg = tan(s);
      const ped = p.clone().addScaledVector(n, side * PLAT);
      const top = it.kind === "c" ? .62 : .76;
      // kaide: kaba yontulmuş taş blok, üstünde ince taş tabla
      const g = new THREE.Group(); g.position.copy(ped); g.rotation.y = Math.atan2(n.x, n.z) + (R() - .5) * .3;
      if (it.kind === "c") { // çelik sehpası: ahşap tezgâh, üstünde küçük saksılar
        const wood = M.wood; const tb = new THREE.Mesh(new THREE.BoxGeometry(1.2, .05, .42), wood); tb.position.y = top; tb.castShadow = tb.receiveShadow = true; g.add(tb);
        for (const x of [-.52, .52]) for (const z of [-.16, .16]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.05, top, .05), wood); l.position.set(x, top / 2, z); l.castShadow = true; g.add(l); }
        const n0 = Math.min(it.n || 3, 9); for (let k = 0; k < n0; k++) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.045, .035, .08, 10), new THREE.MeshStandardMaterial({ color: 0x9a5a3a, roughness: .9 })); pot.position.set(-.45 + k * (.9 / Math.max(1, n0 - 1)), top + .065, (k % 2 - .5) * .12); pot.castShadow = true; g.add(pot);
          const sprout = makeTree("c" + k, { h: .1, r0: .005, branches: 3, leaf: ["#6f9e4c", "#84b25a"], card: "broad", leafS: .02, perPad: 12, spread: .9, roots: 0, radial: 5 }, M); sprout.position.copy(pot.position).add(new THREE.Vector3(0, .04, 0)); g.add(sprout); }
      } else if (ASSETS.kaide) {
        const kd = A(i % 2 && ASSETS.kaide_b ? "kaide_b" : "kaide"); g.add(kd);
        var bz = makeBonsai(it.t, it.sp, season, it.phase, M);
        { const hit = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .75, 8), hitMat); hit.position.y = .36; hit.userData.hit = true; bz.add(hit); }
        if (it.t.model && api.model) { const tok = buildTok, md = it.t.model, host0 = bz;
          loadModel(md.id, api.model, md.ext).then(obj => { if (!obj || tok !== buildTok) return; for (const c of [...host0.children]) if (!c.userData.hit) host0.remove(c); host0.add(fitModel(obj, md)); patchAll(); snowShadowLater(); shadowAt = -1; dirty = true; kick(); }).catch(() => {}); }
        bz.position.y = top; bz.rotation.y = Math.PI + (R() - .5) * .4; g.add(bz);
      } else {
        // kaide: yuvarlak kenarlı taş blok, dibinde yosun eteği, üstünde taş tabla; karda tablanın kenarı beyazlanır
        const blk = new THREE.Mesh(displace(rbox(.46, top - .06, .46, .05), .01, 3.2, i * 7), M.stone); blk.position.y = (top - .06) / 2; blk.castShadow = blk.receiveShadow = true; g.add(blk);
        const slab = new THREE.Mesh(displace(rbox(.62, .07, .52, .025), .006, 5, i * 3), M.stoneDark); slab.position.y = top - .035; slab.castShadow = slab.receiveShadow = true; g.add(slab);
        const moss = new THREE.Mesh(displace(rbox(.53, .07, .53, .03), .012, 7, i * 5), M.mossSolid); moss.position.y = .03; moss.receiveShadow = true; g.add(moss);
        const sw = new THREE.Mesh(frameGeo(.6, .5, .38, .29, .012), M.snow); sw.position.y = top - .002; sw.castShadow = true; g.add(sw); snowD.push(sw);
        var bz = makeBonsai(it.t, it.sp, season, it.phase, M);
        // görünmez dokunma hacmi: ince dalların arasına dokunmak da ağacı seçsin
        { const hit = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .75, 8), hitMat); hit.position.y = .36; hit.userData.hit = true; bz.add(hit); }
        if (it.t.model && api.model) { const tok = buildTok, md = it.t.model, host0 = bz; // tarama gelene kadar türden ağaç görünür
          loadModel(md.id, api.model, md.ext).then(obj => { if (!obj || tok !== buildTok) return; for (const c of [...host0.children]) if (!c.userData.hit) host0.remove(c); host0.add(fitModel(obj, md)); shadowAt = -1; dirty = true; kick(); }).catch(() => {}); } bz.position.y = top; bz.rotation.y = Math.PI + (R() - .5) * .4; g.add(bz);
      }
      zones.push({ c: ped.clone(), r0: .36, R: .98 }); // tırmık halkaları aşağıda, bütün bahçenin tırmık iziyle birlikte
      dyn.add(g);
      // arkada 1–3 metre mesafede ağaçlar: akçaağaç ve çam, mevsime göre
      for (let k = 0; k < 3; k++) {
        const W = !!(ASSETS.duvar && ASSETS.cit), off0 = 1.8 + R() * 1.6, off = W ? 1.75 + (off0 - 1.8) * .4 : off0, along = (k - 1) * 1.6 + (R() - .5) * .8, q = ped.clone().addScaledVector(n, side * off).addScaledVector(tg, along);
        if (!clear(q)) continue;
        const maple = R() < .55, h = 2.6 + R() * 1.6, gl = maple ? (k % 2 ? "akcaagac_2" : "akcaagac_1") : (k % 2 ? "cam_2" : "cam_1");
        if (W && ASSETS[gl]) { if (maple && season === "spring") R(); const tr = A(gl); tr.scale.setScalar(h / (maple ? 4.8 : 5)); tr.position.copy(q); tr.rotation.y = R() * 6; seasonLeaves(tr, maple); dyn.add(tr); continue; }
        const look = maple ? { leaf: { spring: ["#8cbc5a", "#a2cc6a", "#79a84c"], summer: ["#4c7f36", "#5c9141", "#3f6e2e"], autumn: ["#c7422a", "#e1622c", "#ad3224", "#e79a35"], winter: [] }[season], bare: season === "winter", blossom: season === "spring" && R() < .4 ? ["#f3c2d1", "#f7d6e0"] : null }
          : { leaf: ["#3d5c3a", "#4a6c43", "#33502f"], snow: season === "winter" && SKY.snowy };
        const tr = makeTree(1000 + i * 10 + k, { h, r0: .09, branches: maple ? 7 : 6, card: maple ? "maple" : "needle", leafS: maple ? .2 : .22, perPad: look.bare ? 0 : 40, twigs: look.bare ? 6 : 0, padH: maple ? 1.2 : .7, spread: maple ? 1.2 : 1.4, dark: !maple, roots: 0, ...look }, M);
        tr.position.copy(q); tr.rotation.y = R() * 6; dyn.add(tr);
      }
      // kaide yanında budanmış çalı (o-karikomi)
      { const q = ped.clone().addScaledVector(n, side * .7).addScaledVector(tg, (R() < .5 ? -1 : 1) * .85);
        // GLB çalı: alçak ve kaidenin yanına kaymış, ağacın arkasında koyu fon olmasın (koyu yeşil ardıç onunla karışıyordu)
        if (ASSETS.cali_1) { const b = A(i % 2 && ASSETS.cali_2 ? "cali_2" : "cali_1"); b.position.copy(q).addScaledVector(tg, Math.sign(q.clone().sub(ped).dot(tg)) * .35); b.rotation.y = i * 1.7; b.scale.setScalar(.42); dyn.add(b); } else {
        const bush = makeTree(5000 + i, { h: .5, r0: .02, branches: 5, leaf: ["#4f7a3a", "#5d8a44", "#44702f"], card: "broad", leafS: .09, perPad: 60, padW: 1.6, padH: 1.3, spread: 1.6, roots: 0 }, M); bush.position.copy(q); dyn.add(bush); } }
      // bakış yüksekliği: varsayılan boydaki ağaçta aynı; daha uzun/kısa ağaçta ya da taramada orantılı (kaskad aşağı sarktığı için biraz daha alçak)
      const hh = it.t?.model ? (it.t.model.hcm || 45) / 100 : ((it.t?.look?.h || 44) / 100 + .09), look = ped.clone(); look.y = top + .24 * clamp(hh / .53, .7, 1.35) * (it.t?.look?.style === "kengai" && !it.t?.model ? .75 : 1);
      // alçak taş fener (oki-dōrō): kaidenin yol tarafında, kameraya yakın köşede; ağacın önünü kapatmaz
      const lamp = ped.clone().addScaledVector(tg, -.65).addScaledVector(n, -side * .45); lamp.y = 0;
      addLamp(lamp, ped, R() * 3); lamp.y = .42;
      // kayıtlı "ön": ağaç, kameraya kullanıcının seçtiği yüzüyle bakar
      if (bz && it.front != null) { const cp = at(s - CBACK).addScaledVector(nrm(s - CBACK), -side * CLAT), cy = Math.atan2(-(look.x - cp.x), -(look.z - cp.z)); bz.rotation.y = cy + Math.PI + it.front - g.rotation.y; }
      // çapraz bakış: kamera kaideye yandan değil, yolun gerisinden ~45° açıyla bakar; duraklar arası dönüş 180° yerine ~90° olur
      stops.push({ kind: it.kind, id: it.id, s: s - CBACK, lat: -side * CLAT, y: 1.45, look, ped, g, lamp, bz: it.kind === "c" ? null : bz });
      pedestals.push(g);
    });
    if (cut) { // aynı kaide kodu, ayrı durak
      const p = at(BS), n = nrm(BS), ped = p.clone().addScaledVector(n, BLAT), top = .62, g = new THREE.Group(); g.position.copy(ped); g.rotation.y = Math.atan2(n.x, n.z) + .12;
      // ahşap tezgâh: tahta tabla, kalın ayaklar, altında kuşak; saksılar kenarlı pişmiş toprak
      if (ASSETS.sehpa) g.add(A("sehpa")); else {
      const wood = M.plank, tb = new THREE.Mesh(rbox(1.2, .05, .42, .014), wood); tb.position.y = top; tb.castShadow = tb.receiveShadow = true; g.add(tb);
      for (const x of [-.52, .52]) for (const z of [-.16, .16]) { const l = new THREE.Mesh(rbox(.056, top - .02, .056, .012), wood); l.position.set(x, (top - .02) / 2, z); l.castShadow = true; g.add(l); }
      for (const z of [-.16, .16]) { const ap = new THREE.Mesh(rbox(1.0, .06, .026, .008), wood); ap.position.set(0, top - .06, z); ap.castShadow = true; g.add(ap); }
      for (const x of [-.52, .52]) { const ap = new THREE.Mesh(rbox(.026, .06, .3, .008), wood); ap.position.set(x, top - .06, 0); g.add(ap); }
      { const sn = new THREE.Mesh(rbox(1.12, .014, .36, .006), M.snow); sn.position.y = top + .027; g.add(sn); snowD.push(sn); } }
      const potG = lathe(V2([[0, -.04], [.033, -.04], [.04, .022], [.049, .026], [.049, .04], [.042, .04], [.039, .03], [0, .03]]), 16), soilG = new THREE.CircleGeometry(.038, 14).rotateX(-Math.PI / 2).translate(0, .031, 0);
      const n0 = Math.min(cut.n || 3, 9); for (let k = 0; k < n0; k++) { const pot = new THREE.Mesh(potG, M.pot); pot.add(new THREE.Mesh(soilG, M.potSoil)); pot.position.set(-.45 + k * (.9 / Math.max(1, n0 - 1)), top + .065, (k % 2 - .5) * .12); pot.castShadow = true; g.add(pot);
        const sprout = makeTree("c" + k, { h: .1, r0: .005, branches: 3, leaf: ["#6f9e4c", "#84b25a"], card: "broad", leafS: .02, perPad: 12, spread: .9, roots: 0, radial: 5 }, M); sprout.position.copy(pot.position).add(new THREE.Vector3(0, .04, 0)); g.add(sprout); }
      zones.push({ c: ped.clone(), r0: .7, R: 1.12 }); dyn.add(g);
      const look = ped.clone(); look.y = top + .1;
      bench = { kind: "c", id: cut.id, s: bCamS, lat: -.3, y: 1.4, look, ped, g, bz: null };
      // tezgâhın feneri: kameraya yakın ucunda, yol tarafında (tezgâha düşen sarı ışığın kaynağı)
      const bl = ped.clone().addScaledVector(tan(BS), -.95).addScaledVector(n, -.3); bl.y = 0; addLamp(bl, ped, .4);
      lampPos.unshift(lampPos.pop()); // girişten görünen ilk fenerler önce ışık alsın
    }
    lampM.forEach((ms, k) => { const g = instAsset(k ? "fener_kucuk_b" : "fener_kucuk", ms); if (g) dyn.add(g); });
    if (lampStone.length) { const a = new THREE.Mesh(THREE.mergeGeometries(lampStone), M.stone), b = new THREE.Mesh(THREE.mergeGeometries(lampGlass), lampWin), c = new THREE.Mesh(THREE.mergeGeometries(lampSnow), M.snow);
      a.castShadow = a.receiveShadow = true; c.castShadow = true; dyn.add(a, b, c); snowD.push(c); }
    if (lantern) zones.push({ c: lantern.position.clone(), r0: .3, R: .72 });
    // zemin: tırmıklı çakıl, dere taşı şeridi, yosun çimi, süs çimi; kar ve ıslaklık gölgelendiriciyle
    if (ground) ground.dispose(); ground = makeGround({ THREE, at, nrm, tan, PL, zones, season, rng: rngOf(4242), fx, leafSpots: bgLeafSpots }); dyn.add(ground.group);
    showSnow(); patchAll(); snowShadowLater();
    placeLamps(lampPos);
    if (stops.length > 1) { const p1 = stops[1].ped, p2 = (stops[2] || stops[1]).ped, L = stops[0].look; L.set(p1.x * .6 + p2.x * .4, .6, p1.z * .6 + p2.z * .4); }
    buildCamPath();
  }

  /* gökyüzü, ışık, hava */
  const sky = new THREE.Sky(); sky.scale.setScalar(300); scene.add(sky);
  const su = sky.material.uniforms; su.rayleigh.value = 1.6; su.mieCoefficient.value = .004; su.mieDirectionalG.value = .82;
  const hemi = new THREE.HemisphereLight(0xdfe8f2, 0x6b6450, .8); scene.add(hemi);
  const sunL = new THREE.DirectionalLight(0xfff1dc, 2.6); sunL.castShadow = true; sunL.shadow.mapSize.set(1024, 1024); sunL.shadow.bias = -.0004; sunL.shadow.normalBias = .02;
  Object.assign(sunL.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: .5, far: 60 }); scene.add(sunL, sunL.target);
  // gece ve alacakaranlık gökyüzü: Preetham gökyüzü güneş batınca kararır, yerine yumuşak bir geçişli kubbe
  const nightSky = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x0b1631) }, hor: { value: new THREE.Color(0x34466c) }, glow: { value: new THREE.Color(0x000000) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "uniform vec3 top; uniform vec3 hor; uniform vec3 glow; varying vec3 vP; void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h,.55)) + glow * pow(1.-h, 6.); gl_FragColor = vec4(c,1.); }" }));
  nightSky.visible = false; scene.add(nightSky);
  // bulut katmanı
  const cloudTex = canvasTex(512, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h;
      const n = fbm3(Math.cos(u * 6.283) * 3 + 9, Math.sin(u * 6.283) * 3, v * 7, 6); const a = clamp((n - .44) * 3.2, 0, 1) * clamp((.55 - Math.abs(v - .3)) * 2.4, 0, 1); const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = a * 255; } g.putImageData(im, 0, 0); }, 1);
  cloudTex.wrapT = THREE.ClampToEdgeWrapping;
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(250, 32, 16), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false, opacity: 0 })); scene.add(clouds);
  // yıldızlar ve ay
  const starG = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 1600; i++) { const a = R() * 6.283, b = Math.acos(R() * .9 + .1); sp.push(Math.cos(a) * Math.sin(b) * 240, Math.cos(b) * 240, Math.sin(a) * Math.sin(b) * 240); }
  starG.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(stars);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0xf3efe2, fog: false, transparent: true, opacity: 0 })); scene.add(moon);
  // yağmur / kar
  let fall = null;
  function setFall(kind, amt = 1) {
    if (fall && fall.userData.kind === kind) { fall.geometry.setDrawRange(0, Math.round(fall.userData.n * amt) * (kind === "snow" ? 1 : 2)); fall.material.opacity = kind === "snow" ? .9 : .25 + .2 * amt; return; }
    if (fall) { scene.remove(fall); fall.geometry.dispose(); fall = null; } if (!kind) return;
    const n = kind === "snow" ? 2500 : 3000, pos = new Float32Array(n * (kind === "snow" ? 3 : 6));
    for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 16, y = Math.random() * 9, z = (Math.random() - .5) * 16;
      if (kind === "snow") pos.set([x, y, z], i * 3); else pos.set([x, y, z, x + .02, y - .28, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    fall = kind === "snow" ? new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .035, transparent: true, opacity: .9, depthWrite: false }))
      : new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc8d4e2, transparent: true, opacity: .35 }));
    fall.userData.kind = kind; fall.userData.n = n; fall.frustumCulled = false; scene.add(fall); setFall(kind, amt);
  }

  function applyWeatherCode() { const c = (api.weather() || {}).weather_code ?? 0; SKY.snowy = (c >= 71 && c <= 77) || c === 85 || c === 86; }
  function applyWeather() {
    const w = api.weather() || {}, ll = api.latlon(), now = new Date(), so = api.sun?.();
    const { el, az } = so || (ll ? sunPos(now, ll[0], ll[1]) : { el: .6, az: 2.2 });
    SKY.el = el; SKY.night = el < -.06; SKY.cloud = clamp((w.cloud_cover ?? 20) / 100, 0, 1);
    const code = w.weather_code ?? 0; SKY.snowy = (code >= 71 && code <= 77) || code === 85 || code === 86;
    const rainy = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
    // yön: bahçenin "kuzeyi" -Z. Güneş yönü sahneye çevrilir
    const phi = Math.PI / 2 - Math.max(el, -.2), theta = az;
    SKY.sun.setFromSphericalCoords(1, phi, Math.PI - theta);
    su.sunPosition.value.copy(SKY.sun); su.turbidity.value = lerp(3, 14, SKY.cloud); su.rayleigh.value = lerp(1.4, .6, SKY.cloud) * (SKY.night ? .25 : 1);
    const day = clamp(Math.sin(Math.max(el, 0)) * 2.2, 0, 1), dim = 1 - .62 * SKY.cloud;
    sunL.intensity = SKY.night ? 1.1 : 3.0 * day * dim + .12;
    sunL.color.setHSL(lerp(.07, .11, day), lerp(.8, .35, day), lerp(.62, .9, day));
    if (SKY.night) sunL.color.set(0x9db2d8); // ay ışığı
    hemi.intensity = SKY.night ? .95 : lerp(.7, 1.05, day) * (1 - .2 * SKY.cloud) + .35 * SKY.cloud;
    hemi.color.set(SKY.night ? 0x4a5f8c : SKY.cloud > .6 ? 0xd9dde2 : 0xdbe7f3); hemi.groundColor.set(SKY.night ? 0x1c2230 : SKY.snowy ? 0x9a9ea4 : 0x6a7048); // yosun çiminden yeşilimsi sekme ışığı
    // alacakaranlık: güneş ufkun altına inince Preetham yerine geçişli kubbe
    const dusk = clamp((.03 - el) / .25, 0, 1); nightSky.visible = dusk > 0; sky.visible = dusk < 1;
    nightSky.material.uniforms.top.value.set(0x111f40).lerp(new THREE.Color(0x3d5a8a), 1 - dusk);
    nightSky.material.uniforms.hor.value.set(0x2c3b5e).lerp(new THREE.Color(0xd99a6c), (1 - dusk) * .8);
    nightSky.material.uniforms.glow.value.set(0x2a1a10).multiplyScalar(1 - dusk);
    const fogC = SKY.night ? new THREE.Color(0x141b2b) : new THREE.Color().setHSL(.58, lerp(.35, .08, SKY.cloud), lerp(.62, .78, day) * (1 - .1 * SKY.cloud));
    if (!SKY.night && el < .18) fogC.lerp(new THREE.Color(0xf1c79a), clamp((.18 - el) * 4, 0, .6));
    // karanlıkta sis gökyüzünün ufuk rengine karışır: uzaktaki ev ve ağaçlar gökyüzünden açık, soluk bir leke gibi durmaz
    fx.setSky(fogC.clone().lerp(new THREE.Color(0xdfe8f2), .4), SKY.night ? .3 : 1); hwMove = true;
    fogC.multiplyScalar(lerp(.5, 1, clamp((el + .06) / .2, 0, 1))); // güneş battıkça sis de kararır
    if (dusk > 0) fogC.lerp(nightSky.material.uniforms.top.value.clone().multiplyScalar(.7), Math.sqrt(dusk)); // uzaktaki siluetler gökyüzünden koyu kalır
    scene.fog = new THREE.FogExp2(fogC, SKY.night ? .03 : lerp(.011, .055, SKY.cloud * .7 + (code === 45 || code === 48 ? .7 : 0))); // açık havada hafif pus (Bonsai Empire), sisli havada yoğun
    clouds.material.opacity = SKY.cloud * (SKY.night ? .25 : .95); clouds.material.color.set(SKY.cloud > .6 ? 0xc6cbd2 : 0xffffff);
    if (SKY.night) clouds.material.color.set(0x2a3346);
    stars.material.opacity = SKY.night ? 1 - SKY.cloud : 0; moon.material.opacity = SKY.night ? 1 - SKY.cloud * .8 : 0;
    moon.position.set(-60, 120, -180); moon.lookAt(0, 0, 0);
    renderer.toneMappingExposure = SKY.night ? 1.12 : lerp(.85, .95, day) * (1 + .2 * SKY.cloud); SKY.expBase = renderer.toneMappingExposure;
    showSnow(); lanternLight.intensity = SKY.night || el < .05 ? 2.2 : 0; lantern.userData.win.material.emissiveIntensity = lanternLight.intensity ? 2 : 0; lampWin.emissiveIntensity = lanternLight.intensity ? 2.2 : 0; for (const m of LAMP_WINS) m.emissiveIntensity = lanternLight.intensity ? 2.2 : 0; for (const m of SHOJIS) m.emissiveIntensity = lanternLight.intensity ? 1.3 : 0; applyLampLights();
    // incelemede ağaca vuran ışık o anki ışığa uysun: gece fener sarısı, gündüz güneşin rengi
    if (lanternLight.intensity) { keyL.color.set(0xffb45a); keyL.intensity = 1.1; } else { keyL.color.copy(sunL.color); keyL.intensity = .5 + .25 * sunL.intensity; }
    if (house?.userData.shoji) { const sj = house.userData.shoji, lit = !!lanternLight.intensity; // gece şoji içeriden yanar, sisin arkasında kaybolmaz
      if (sj.fog === lit) { sj.fog = !lit; sj.needsUpdate = true; } sj.color.set(lit ? 0x1a140e : 0xffffff); sj.emissiveIntensity = lit ? 1.4 : 0; }
    // şiddet hava kodundan: çisenti az, sağanak ve fırtına çok; kar da öyle
    const amt = SKY.snowy ? (code === 75 || code === 86 ? 1 : code === 73 ? .7 : code === 77 ? .3 : .45)
      : code >= 95 || code === 65 || code === 82 ? 1 : code === 63 || code === 81 ? .75 : code >= 51 && code <= 55 ? .3 : .55;
    setFall(SKY.snowy ? "snow" : rainy ? "rain" : null, amt);
    SKY.storm = code >= 95; SKY.hemiBase = hemi.intensity;
    shadowAt = -1; dirty = true;
  }

  /* kamera rayı: duraklar arasında yol boyunca süzülür */
  let pos = api.startStop?.() || 0, target = pos, vel = 0, dirty = true, running = true, lastT = performance.now();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* Kamera yolu yürür gibi izler: durakta kaideye bakar, yolda başını yola çevirir, göz hizası sabit kalır.
     Böylece geçişte aşağı bakıp savrulmaz. */
  const vA = new THREE.Vector3(), tmp = new THREE.Vector3(), mtx = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qF = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const qLook = (q, eye, tgt) => q.setFromRotationMatrix(mtx.lookAt(eye, tgt, UP));
  let shadowAt = -1;
  const SPRING_W = 3.8; let rel = null; // bırakma eğrisi
  // Kameranın en yüksek hızı (m/sn; ~12 km/sa, hafif koşu). Duraklar arası mesafe farklı olduğu için hız metreyle sınırlanır.
  const MAXMS = 4.5;
  const segLen = p => { if (stops.length < 2) return 3; const i = clamp(Math.floor(p), 0, stops.length - 2); return Math.max(.5, stops[i + 1].cl - stops[i].cl); };
  let bench = null, bt = 0, btTo = 0, btw = null, btDone = 0, pendGo = null;
  const poseOf = S => { const p = at(S.s).addScaledVector(nrm(S.s), S.lat).setY(S.y), dx = S.look.x - p.x, dz = S.look.z - p.z; return [p, Math.atan2(-dx, -dz), Math.atan2(S.look.y - p.y, Math.hypot(dx, dz))]; };
  /* ---------- KAMERA HAREKETİ ----------
     Her durağın bir kamera duruşu var: konum P ve bakış Q (durakta ağaca bakan açı).
     Konum: bütün duruşlardan geçen tek bir yumuşak eğri (Catmull-Rom). Birden fazla ağaç geçerken hız kesintisiz.
     Bakış: iki duruşun açısı arasında doğrudan geçiş (slerp), tek bir yumuşak eğriyle: sıfır hızla başlar, sıfır hızla biter.
     Bakış hiçbir noktaya "kilitlenmez"; bu yüzden kamera yürürken açı kendiliğinden dönmez, son anda savrulmaz.
     Uzak ağaca ya da birden fazla ağaç ötesine giderken bakış o anki açıdan doğrudan hedefin açısına döner. */
  const sm = x => x * x * x * (x * (x * 6 - 15) + 10);
  const sstep = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const ghost = new THREE.PerspectiveCamera();
  let camCurve = null;
  function buildCamPath() {
    stops.forEach(S => { S.P = at(S.s).addScaledVector(nrm(S.s), S.lat).setY(S.y); ghost.position.copy(S.P); ghost.lookAt(S.look); S.Q = ghost.quaternion.clone(); });
    if (bench) { bench.P = at(bench.s).addScaledVector(nrm(bench.s), bench.lat).setY(bench.y); ghost.position.copy(bench.P); ghost.lookAt(bench.look); bench.Q = ghost.quaternion.clone(); }
    camCurve = stops.length > 1 ? new THREE.CatmullRomCurve3(stops.map(S => S.P), false, "centripetal") : null;
    // Girişten 1. ağaca: diğer geçişler gibi kamera önce yolun derinliğine bakarak ilerlesin, ağaca sonra dönsün.
    // Bakış için ara kontrol açısı: yolun ortasından 1. ağacın ilerisindeki yola bakış.
    if (stops.length > 1) { const m = camCurve.getPoint(.5 / (stops.length - 1)); ghost.position.copy(m); ghost.lookAt(at(stops[1].s + 7).setY(1.15)); stops[0].Qm = ghost.quaternion.clone(); }
    let c = 0; stops.forEach((S, k) => { if (k) c += S.P.distanceTo(stops[k - 1].P); S.cl = c; }); // duraklar arası yol uzunluğu (hız sınırı için)
  }
  const camPos = (p, out) => camCurve ? camCurve.getPoint(clamp(p / (stops.length - 1), 0, 1), out) : out.copy(stops[0].P);
  const pathLen = (a, b) => { const L = p => { const i = clamp(Math.floor(p), 0, stops.length - 1), j = Math.min(i + 1, stops.length - 1); return lerp(stops[i].cl, stops[j].cl, p - i); }; return Math.abs(L(b) - L(a)); };
  // Bakış konumla neredeyse doğrusal döner: yavaşlayıp hızlanma zaten zaman eğrisinde. İkinci kez yumuşatmak dönüşü
  // ortadaki kısa ana sıkıştırıp sertleştiriyordu; burada yalnızca hafif bir yumuşatma kalır.
  const turn = f => { f = clamp(f, 0, 1); return lerp(f, sm(f), .35); };
  // Açısal hız sınırı (°/sn): geniş dönüşler daha uzun sürer
  const MAXDEG = 75, angTo = q => cam.quaternion.angleTo(q) * 57.2958;
  function placeBench() {
    const e = bt; cam.position.copy(stops[0].P).lerp(bench.P, e); cam.quaternion.copy(stops[0].Q).slerp(bench.Q, sm(e));
    finishCam(Math.sin(Math.PI * e));
  }
  let handoff = null; const qT = new THREE.Quaternion();
  let jump = null; // { a, b, q0 }: bakış o anki açıdan doğrudan hedefin açısına döner, aradaki ağaçlara bakmaz
  /* Uzak ağaca gidiş (iki ya da daha fazla durak): hedef ağaç ekranda hep son duracağı kadraja doğru ilerler.
     Ağaca uzaklık hiç artmadan başlangıçtan son uzaklığa iner (yolun kıvrımı yakınlaşıp uzaklaştırmaz),
     bakış da ağaca göre tanımlanır: ağacın ekrandaki yeri baştaki yerinden son yerine tek yönde kayar. */
  const fV = new THREE.Vector3(), fB = new THREE.Vector3(), fZ = new THREE.Vector3(), fA = new THREE.Quaternion(), fD = new THREE.Quaternion();
  const aimQ = (p, T, out) => { ghost.position.copy(p); ghost.lookAt(T); return out.copy(ghost.quaternion); };
  function mkJump(b) { const j = { a: pos, b, q0: cam.quaternion.clone() };
    if (Math.abs(b - Math.round(pos)) >= 2 && stops[b].look) { const T = stops[b].look; camPos(pos, fV);
      j.far = true; j.o0 = cam.position.clone().sub(fV); j.r0 = cam.position.distanceTo(T);
      j.d0 = aimQ(cam.position, T, new THREE.Quaternion()).invert().multiply(j.q0);
      // yolun kendi uzaklığı (azalan yerlerde aynen izlenir, yolun kıvrılıp uzaklaştığı yerde yalnızca hafifçe düzeltilir)
      const S = stops[b]; fZ.set(0, 0, 1).applyQuaternion(S.Q).multiplyScalar(fr.toBack); const N = 48, rm = []; let m = Infinity;
      for (let k = 0; k <= N; k++) { const e = k / N; camPos(j.a + (b - j.a) * e, fV).addScaledVector(j.o0, 1 - e).addScaledVector(fZ, e); m = Math.min(m, fV.distanceTo(T)); rm.push(m); }
      // son uzaklığın altına inilmez: yol ağacın yanından geçip sonra geri çekiliyorsa kamera o uzaklıkta kalır
      const r1 = fV.distanceTo(T); j.rm = rm.map((v, k) => .85 * Math.max(v, r1) + .15 * lerp(j.r0, r1, k / N)); }
    return j; }
  function placeFar(e, w) { const S = stops[jump.b], T = S.look;
    // son duruş (geri çekilme dahil) ve şu anki temel nokta: yol eğrisi + baştaki/sondaki geri çekilmenin karışımı
    fZ.set(0, 0, 1).applyQuaternion(S.Q).multiplyScalar(fr.back); fB.copy(S.P).add(fZ);
    camPos(pos, cam.position); cam.position.addScaledVector(jump.o0, 1 - e).addScaledVector(fZ, e);
    const q = e * (jump.rm.length - 1), k0 = Math.min(Math.floor(q), jump.rm.length - 2), rmE = lerp(jump.rm[k0], jump.rm[k0 + 1], q - k0);
    const r = rmE + (fB.distanceTo(T) - jump.rm[jump.rm.length - 1]) * e; // sondaki küçük fark (geri çekilme hâlâ oturuyorsa) yavaşça katılır
    fV.copy(cam.position).sub(T); cam.position.copy(T).addScaledVector(fV, r / Math.max(1e-4, fV.length()));
    // bakış: ağaca bakan açı × (baştaki sapma → sondaki sapma)
    aimQ(fB, T, fA); fD.copy(fA.invert()).multiply(S.Q); fD.slerpQuaternions(jump.d0, fD.clone(), w);
    aimQ(cam.position, T, fA); cam.quaternion.copy(fA).multiply(fD);
    finishCam(0, true); }
  function placeCam() {
    if (!stops.length) return;
    if (bench && bt > 0) return placeBench();
    camPos(pos, cam.position);
    if (jump) { const e = clamp((pos - jump.a) / (jump.b - jump.a), 0, 1), w = turn(e), QB = stops[jump.b].Q, Qm = stops[0].Qm;
      if (jump.far) return placeFar(e, w);
      // giriş ile 1. ağaç arasında (iki yönde de) bakış yolun derinliğinden geçer
      if (Qm && ((jump.b === 1 && jump.a < 1) || (jump.b === 0 && jump.a <= 1))) { qT.copy(jump.q0).slerp(Qm, w); cam.quaternion.copy(Qm).slerp(QB, w); cam.quaternion.slerpQuaternions(qT, cam.quaternion.clone(), w); }
      else cam.quaternion.copy(jump.q0).slerp(QB, w);
      finishCam(Math.min(1, Math.min(e, 1 - e) * 4)); return; }
    const i = clamp(Math.floor(pos), 0, stops.length - 1), j = Math.min(i + 1, stops.length - 1), f = clamp(pos - i, 0, 1);
    if (i === 0 && j === 1 && stops[0].Qm) { // ikinci dereceden küresel eğri: ara açıya yaklaşır ama durmadan geçer
      const w = turn(f); qT.copy(stops[0].Q).slerp(stops[0].Qm, w); cam.quaternion.copy(stops[0].Qm).slerp(stops[1].Q, w); cam.quaternion.slerpQuaternions(qT, cam.quaternion.clone(), w);
    } else cam.quaternion.copy(stops[i].Q).slerp(stops[j].Q, i === j ? 0 : turn(f));
    // bir geçişin ortasında sürüklemeye başlanırsa bakış o anki açıdan yumuşakça devralınır
    if (handoff) { const w = sstep((performance.now() - handoff.t0) / 350); if (w >= 1) handoff = null; else cam.quaternion.slerpQuaternions(handoff.q, cam.quaternion.clone(), w); }
    finishCam(i === j ? 0 : Math.sin(Math.PI * f));
  }
  const yp = (from, to) => { const dx = to.x - from.x, dz = to.z - from.z; return [Math.atan2(-dx, -dz), Math.atan2(to.y - from.y, Math.hypot(dx, dz))]; };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function finishCam(m, noBack) { // m: yolun ortasında olma oranı (durakta 0)
    // kartlar uzunsa ağaç üstteki boşluğa sığsın: kamera biraz geri çekilir (durakta), görüntü merkezi boşluğun ortasına kayar
    if (fr.back > .001 && !noBack) { const k = 1 - m * .6; cam.position.addScaledVector(tmp.set(0, 0, 1).applyQuaternion(cam.quaternion), fr.back * k); }
    // gölgeler yalnızca durunca yenilenir; kaydırırken her karede gölge hesaplanmaz
    if (bench && bt > .98 && shadowAt !== "b") { shadowAt = "b"; sunL.target.position.copy(bench.ped); sunL.position.copy(bench.ped).addScaledVector(SKY.sun, 20); sunL.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
    const near = Math.round(pos); if (bt === 0 && !jump && near !== shadowAt && Math.abs(pos - near) < .02 && Math.abs(pos - target) < .02) { shadowAt = near; const c = (stops[near].ped || stops[near].look);
      sunL.target.position.copy(c); sunL.position.copy(c).addScaledVector(SKY.sun, 20); sunL.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
  }
  function settle() { const n = Math.round(clamp(target, 0, stops.length - 1)); api.onStop?.(n); }
  let lastStop = -1;
  /* ---------- İnceleme: ağaca dokununca kaideden kalkıp kameranın önünde süzülür, döndürülür; arka plan bulanır ----------
     Arka plan bir kez yakalanır ve bulanıklaştırılır (kamera sabit durduğu için), sonra her karede yalnızca ağaç çizilir. */
  const L1 = 1;
  sunL.layers.enable(L1); hemi.layers.enable(L1);
  const rtOpt = { type: THREE.HalfFloatType, depthBuffer: true };
  let rtA = null, rtB = null;
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qScene = new THREE.Scene(), qGeo = new THREE.PlaneGeometry(2, 2);
  const blurMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: "uniform sampler2D t; uniform vec2 dir; varying vec2 vU; void main(){ vec4 c = texture2D(t, vU) * .227; c += (texture2D(t, vU + dir * 1.38) + texture2D(t, vU - dir * 1.38)) * .316; c += (texture2D(t, vU + dir * 3.23) + texture2D(t, vU - dir * 3.23)) * .07; gl_FragColor = c; }" });
  const showMat = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, m: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: "uniform sampler2D a; uniform sampler2D b; uniform float m; varying vec2 vU; void main(){ vec4 c = mix(texture2D(a, vU), texture2D(b, vU) * vec4(.92,.93,.95,1.), m); gl_FragColor = c; }" }); // ekrandaki renkler: yeniden ton eşleme yok
  const quad = new THREE.Mesh(qGeo, blurMat); quad.frustumCulled = false; qScene.add(quad);
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qScene, qCam); }
  // Arka plan, ekrana çizilen karenin birebir kopyasından alınır: gökyüzü ve ışık incelemeye geçerken renk değiştirmez, yalnızca bulanır
  let fbTex = null; const dbs = new THREE.Vector2();
  function captureBackground() {
    renderer.getDrawingBufferSize(dbs); const w = dbs.x, h = dbs.y;
    if (!fbTex || fbTex.image.width !== w || fbTex.image.height !== h) { fbTex?.dispose(); [rtA, rtB].forEach(r => r && r.dispose());
      fbTex = new THREE.FramebufferTexture(w, h); rtA = new THREE.WebGLRenderTarget(w >> 2, h >> 2, rtOpt); rtB = new THREE.WebGLRenderTarget(w >> 2, h >> 2, rtOpt); }
    placeCam(); cam.layers.set(0); drawScene(true); renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(fbTex);
    blurMat.uniforms.t.value = fbTex; blurMat.uniforms.dir.value.set(0, 0); pass(blurMat, rtA);
    for (const r of [1, 2, 3.5]) { blurMat.uniforms.t.value = rtA.texture; blurMat.uniforms.dir.value.set(r / rtA.width, 0); pass(blurMat, rtB);
      blurMat.uniforms.t.value = rtB.texture; blurMat.uniforms.dir.value.set(0, r / rtA.height); pass(blurMat, rtA); }
    renderer.setRenderTarget(null); showMat.uniforms.a.value = fbTex; showMat.uniforms.b.value = rtA.texture;
  }
  /* Alan derinliği (hafif): sahne yarı kayan noktalı bir hedefe çizilir, ağacın gerisi yumuşakça bulanır, ton eşleme en sonda yapılır.
     Tiny Glade'deki kadar kısa değil: odak çevresi net, ancak ~1,4 kat uzaktan sonra başlayıp birkaç metrede tamamlanır. */
  const dof = { on: api.dof ? api.dof() !== false : true, rt: null, h1: null, h2: null, focus: 4 };
  const quadMat = (frag, uni, tm) => new THREE.ShaderMaterial({ uniforms: uni, depthTest: false, depthWrite: false, toneMapped: tm, vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: frag });
  const dofBlur = quadMat("uniform sampler2D t; uniform vec2 dir; varying vec2 vU; void main(){ vec4 c = texture2D(t, vU) * .227; c += (texture2D(t, vU + dir * 1.38) + texture2D(t, vU - dir * 1.38)) * .316; c += (texture2D(t, vU + dir * 3.23) + texture2D(t, vU - dir * 3.23)) * .07; gl_FragColor = c; }",
    { t: { value: null }, dir: { value: new THREE.Vector2() } }, false);
  const dofComp = quadMat(`uniform sampler2D tC; uniform sampler2D tB; uniform sampler2D tD; uniform float near, far, focus, amt; varying vec2 vU;
    float lin(float d){ float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
    void main(){ vec4 c = texture2D(tC, vU); vec4 b = texture2D(tB, vU); float dist = lin(texture2D(tD, vU).x);
      float k = smoothstep(focus * 1.4, focus * 1.4 + 8., dist) * amt + smoothstep(focus * .5, focus * .22, dist) * amt * .45;
      vec3 col = mix(c.rgb, b.rgb, clamp(k, 0., 1.));
      float l = dot(col, vec3(.2126, .7152, .0722)); col = mix(vec3(l), col, 1.1); // hafif doygunluk (ACES griliğini dengeler)
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { tC: { value: null }, tB: { value: null }, tD: { value: null }, near: { value: .1 }, far: { value: 200 }, focus: { value: 4 }, amt: { value: .85 } }, true);
  function drawScene(force) {
    if (!dof.on || (insp && !force)) { renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
    renderer.getDrawingBufferSize(dbs); const w = dbs.x, h = dbs.y;
    if (!dof.rt || dof.rt.width !== w || dof.rt.height !== h) { dof.rt?.dispose(); dof.h1?.dispose(); dof.h2?.dispose();
      dof.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h) });
      dof.h1 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType }); dof.h2 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType }); }
    renderer.setRenderTarget(dof.rt); renderer.render(scene, cam);
    dofBlur.uniforms.t.value = dof.rt.texture; dofBlur.uniforms.dir.value.set(0, 0); pass(dofBlur, dof.h1);
    for (const r of [1, 2.4]) { dofBlur.uniforms.t.value = dof.h1.texture; dofBlur.uniforms.dir.value.set(r / dof.h1.width, 0); pass(dofBlur, dof.h2);
      dofBlur.uniforms.t.value = dof.h2.texture; dofBlur.uniforms.dir.value.set(0, r / dof.h1.height); pass(dofBlur, dof.h1); }
    const st = stops[clamp(Math.round(pos), 0, stops.length - 1)]; if (st?.look) dof.focus = Math.max(1.2, cam.position.distanceTo(st.look));
    const u = dofComp.uniforms; u.tC.value = dof.rt.texture; u.tB.value = dof.h1.texture; u.tD.value = dof.rt.depthTexture; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = dof.focus;
    pass(dofComp, null);
  }
  let insp = null; // { st, obj, home:{parent,pos,quat}, from:Matrix, t, dir, ry, rx, vy }
  const setLayer = (o, l) => o.traverse(x => x.layers.set(l));
  function enterInspect(st) {
    const obj = st.bz; if (!obj || insp) return; pos = target; vel = 0; spring = false; tw = null; jump = null;
    insp = { st, obj, home: { parent: obj.parent, pos: obj.position.clone(), quat: obj.quaternion.clone(), scale: obj.scale.clone() }, t: 0, dir: 1, ry: 0, rx: 0, vy: 0 };
    obj.updateMatrixWorld(); insp.wPos = new THREE.Vector3(); insp.wQuat = new THREE.Quaternion(); obj.matrixWorld.decompose(insp.wPos, insp.wQuat, new THREE.Vector3());
    scene.attach(obj); setLayer(obj, L1); captureBackground(); setLayer(obj, L1);
    // kameranın önündeki süzülme noktası: ekranın biraz üstü, 1,45 m ileride
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(0, .12), cam);
    insp.tPos = rc.ray.origin.clone().addScaledVector(rc.ray.direction, 1.45).add(new THREE.Vector3(0, -.27, 0));
    const yaw = new THREE.Euler().setFromQuaternion(cam.quaternion, "YXZ").y; insp.baseYaw = yaw + Math.PI;
    keyL.position.copy(cam.position).add(new THREE.Vector3(-1, 1.6, 0).applyQuaternion(cam.quaternion)); keyL.target.position.copy(insp.tPos); keyL.target.updateMatrixWorld();
    api.onInspect?.(true); kick();
  }
  function setFront() {
    const I = insp; if (!I || I.dir < 0 || !I.st.id) return; I.vy = 0;
    const f = Math.atan2(Math.sin(I.ry), Math.cos(I.ry)); eTmp.set(0, I.baseYaw + I.ry, 0); I.wQuat.setFromEuler(eTmp);
    // kaideye dönünce de aynı yüz kameraya baksın
    const g = I.home.parent; g.updateMatrixWorld(); const gq = new THREE.Quaternion(); g.getWorldQuaternion(gq); I.home.quat.copy(gq.invert().multiply(I.wQuat));
    api.onFront?.(I.st.id, f); leaveInspect();
  }
  function leaveInspect() { if (!insp || insp.dir < 0) return; insp.dir = -1; api.onInspect?.(false); kick(); }
  const qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler(0, 0, 0, "YXZ");
  function stepInspect(dt) {
    const I = insp; I.t = clamp(I.t + I.dir * dt / (reduce ? .05 : .65), 0, 1);
    if (Math.abs(I.vy) > .001 && !rot) { I.ry += I.vy * dt; I.vy *= Math.exp(-dt * 3.2); }
    const e = I.t * I.t * (3 - 2 * I.t);
    I.obj.position.copy(I.wPos).lerp(I.tPos, e); I.obj.position.y += Math.sin(Math.PI * e) * .06;
    eTmp.set(I.rx * e, I.baseYaw + I.ry, 0); qTmp.setFromEuler(eTmp); I.obj.quaternion.copy(I.wQuat).slerp(qTmp, e);
    showMat.uniforms.m.value = e;
    if (I.dir < 0 && I.t === 0) { // yerine oturdu
      setLayer(I.obj, 0); I.home.parent.add(I.obj); I.obj.position.copy(I.home.pos); I.obj.quaternion.copy(I.home.quat); I.obj.scale.copy(I.home.scale); insp = null; }
  }
  function drawInspect() {
    renderer.autoClear = false; renderer.setRenderTarget(null); renderer.clear(); pass(showMat, null);
    renderer.clearDepth(); cam.layers.set(L1); renderer.render(scene, cam); cam.layers.set(0); renderer.autoClear = true;
  }

  // döngü yalnızca bir şey değişirken döner; durunca telefon boşta kalır, dokunuşlar gecikmez
  let looping = false, tw = null, spring = false;
  function kick() { if (!looping && running) { looping = true; lastT = performance.now(); requestAnimationFrame(frame); } }
  function frame(t) {
    if (!running) { looping = false; return; }
    const busy = hwMove || dragging || pos !== target || bt !== btTo || btDone !== btTo || !!fall || dirty || lastStop !== target || fr.off !== fr.toOff || fr.back !== fr.toBack || (insp && (insp.t < 1 || Math.abs(insp.vy) > .001 || rot)) || (insp && insp.dir < 0);
    if (!busy) { looping = false; return; } requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - lastT) / 1000); lastT = t;
    if (insp) { stepInspect(dt); if (insp) { drawInspect(); return; } dirty = true; }
    if (bt !== btTo) { if (!btw || btw.to !== btTo) btw = { from: bt, to: btTo, t0: t, dur: reduce ? 1 : Math.max(1500, 1.5 * stops[0].P.distanceTo(bench.P) / MAXMS * 1000) };
      const u = clamp((t - btw.t0) / btw.dur, 0, 1), k = (1 - Math.cos(Math.PI * u)) / 2; bt = u >= 1 ? btTo : btw.from + (btw.to - btw.from) * k; if (u >= 1) btw = null; dirty = true; }
    if (btDone !== btTo && Math.abs(bt - btTo) < .02) { btDone = btTo; if (btTo) api.onStop?.(stops.length); else if (pendGo != null) { const g = pendGo; pendGo = null; if (g !== 0) { target = g; lastStop = -1; } else api.onStop?.(0); } else api.onStop?.(0); }
    if (dragging) { if (Math.abs(dragTo - pos) > 1e-4) { const lim = reduce ? 9 : MAXMS * 1.4 * dt / segLen(pos); pos += clamp((dragTo - pos) * (1 - Math.exp(-dt * 11)), -lim, lim); dirty = true; } } // parmağı akarak izler
    else if (pos !== target && spring) {
      // Bırakınca: parmağın hızıyla başlar, hedefe yumuşacık süzülür. Beşinci dereceden eğri: varışta hız da ivme de sıfır,
      // yani fren hissi ve "oturma" yok. Süre mesafeden: en yüksek hız sınırı aşılmaz.
      if (!rel || rel.p1 !== target) { const d = target - pos, Lm = pathLen(pos, target), T = reduce ? .2 : Math.min(3.2, Math.max(1.2, 1.875 * Lm / MAXMS, 1.875 * angTo(stops[target].Q) / MAXDEG * (Math.abs(d) < 1.01 ? 1 : .8)));
        let v0 = Math.sign(vel) === Math.sign(d) ? vel : 0; v0 = Math.sign(v0) * Math.min(Math.abs(v0), MAXMS / segLen(pos), 1.4 * Math.abs(d) / T);
        rel = { t0: t, p0: pos, p1: target, v0, T }; jump = mkJump(target); }
      const u = clamp((t - rel.t0) / (rel.T * 1000), 0, 1), u3 = u * u * u, u4 = u3 * u, u5 = u4 * u;
      const h0 = 1 - 10 * u3 + 15 * u4 - 6 * u5, h1 = u - 6 * u3 + 8 * u4 - 3 * u5, h5 = 10 * u3 - 15 * u4 + 6 * u5;
      pos = u >= 1 ? target : h0 * rel.p0 + h1 * rel.T * rel.v0 + h5 * rel.p1; vel = 0;
      if (u >= 1) { pos = target; spring = false; rel = null; jump = null; } dirty = true; }
    else if (pos !== target) {
      // dokunarak gidilen kaide: sabit süreli, yavaş başlayıp yavaş biten geçiş; uzak kaideye gitmek de en fazla 2,6 sn
      // süre: en yüksek hız sınırı aşılmasın (yavaş başlayıp biten geçişte tepe hız ortalamanın 1,5 katı); çok uzun yolda en fazla 4,5 sn
      if (!tw || tw.to !== target) { const L = pathLen(pos, target);
        tw = { from: pos, to: target, t0: t, dur: reduce ? 1 : clamp(Math.max(1500, 1.57 * L / MAXMS * 1000, 1.57 * angTo(stops[target].Q) / MAXDEG * 1000), 1400, 3800) };
        jump = mkJump(target); } // her geçiş o anki bakıştan başlar: araya dokunulsa da sıçramaz
      const u = clamp((t - tw.t0) / tw.dur, 0, 1), k = (1 - Math.cos(Math.PI * u)) / 2; // yumuşak sinüs: yavaş başlar, yavaş biter, tepe hız düşük
      pos = u >= 1 ? target : tw.from + (tw.to - tw.from) * k; if (u >= 1) { tw = null; jump = null; } dirty = true; }
    if (!dragging && bt === 0 && btTo === 0 && lastStop !== target && Math.abs(pos - target) < .025 && Math.abs(vel) < .25 && Number.isInteger(target)) { lastStop = target; settle(); }
    if (SKY.storm) { /* fırtınada ara ara şimşek: kısa çift parlama */ if (!SKY.nf || t > SKY.nf + 400) SKY.nf = t + 3500 + Math.random() * 7000; const f = t > SKY.nf && t < SKY.nf + 90 || t > SKY.nf + 180 && t < SKY.nf + 260 ? 1 : 0;
      const hb = SKY.hemiBase ?? hemi.intensity; if (f) { hemi.intensity = hb + 3; renderer.toneMappingExposure = (SKY.expBase ?? 1) * 1.6; } else if (hemi.intensity !== hb) { hemi.intensity = hb; renderer.toneMappingExposure = SKY.expBase ?? 1; } dirty = true; }
    if (fall) { const p = fall.geometry.attributes.position, snow = fall.userData.kind === "snow", sp = snow ? .6 : 7;
      for (let i = 0; i < p.count; i += snow ? 1 : 2) { let y = p.getY(i) - sp * dt; let x = p.getX(i) + (snow ? Math.sin(t / 900 + i) * .003 : 0);
        if (y < 0) y += 9; p.setXY(i, x, y); if (!snow) p.setXY(i + 1, x + .02, y - .28); }
      p.needsUpdate = true; fall.position.set(cam.position.x, 0, cam.position.z); dirty = true; }
    if (Math.abs(fr.toOff - fr.off) > 1e-4 || Math.abs(fr.toBack - fr.back) > 1e-4) { const a = 1 - Math.exp(-dt * 4); fr.off += (fr.toOff - fr.off) * a; fr.back += (fr.toBack - fr.back) * a;
      if (Math.abs(fr.toOff - fr.off) < 5e-4) fr.off = fr.toOff; if (Math.abs(fr.toBack - fr.back) < 5e-4) fr.back = fr.toBack; applyOffset(); dirty = true; }
    if (hwMove) { hwMove = fx.sync(weatherTarget(), dt, testSt ? 1.2 : 4); dirty = true; }
    if (shadowDue) snowShadowNow();
    if (dirty) { placeCam(); drawScene(); dirty = false; api.onPos?.(pos); }
  }

  /* dokunma: yatay sürükleme kaideler arasında gezdirir; kısa dokunuş ağaca (incelemeye ya da o kaideye gitmeye) */
  let dragging = false, dragTo = 0, sx = 0, sy = 0, sp0 = 0, lastX = 0, lastXt = 0, vx = 0, decided = false, rot = false, t0 = 0;
  const el = renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pid = null;
  function pick(e) {
    const r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    let best = null, bd = 1e9;
    if (bench && bt === 0 && btTo === 0 && Math.abs(pos) < .03 && target === 0 && ray.intersectObject(bench.g, true).length) return "b";
    stops.forEach((st, k) => { if (!st.g) return; const hits = ray.intersectObject(st.g, true); if (hits.length && hits[0].distance < bd) { bd = hits[0].distance; best = k; } });
    return best;
  }
  el.addEventListener("pointerdown", e => { if (pid !== null) return; pid = e.pointerId; sx = lastX = e.clientX; sy = e.clientY; sp0 = pos; decided = false; dragging = false; rot = false; t0 = performance.now(); lastXt = t0; vx = 0; try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  el.addEventListener("pointermove", e => { if (e.pointerId !== pid) return; const dx = e.clientX - sx, dy = e.clientY - sy;
    const now = performance.now();
    if (insp) { // incelemede sürükleme ağacı döndürür
      if (!decided && Math.hypot(dx, dy) > 4) { decided = true; rot = true; }
      if (rot) { const mx = e.clientX - lastX; insp.ry += mx * .012; insp.vy = mx * .012 / Math.max(.008, (now - lastXt) / 1000); kick(); } // yalnızca dikey eksende döner
      lastX = e.clientX; lastXt = now; return; }
    if (!decided && Math.hypot(dx, dy) > 6) { decided = true; dragging = Math.abs(dx) > Math.abs(dy) * .8;
      if (dragging && (bt > 0 || btTo)) { dragging = false; backFromBench(); return; } // sehpadan kaydırınca girişe döner
      if (dragging) { if (jump || tw || spring) handoff = { q: cam.quaternion.clone(), t0: performance.now() }; tw = null; jump = null; rel = null; spring = false; vel = 0; sp0 = pos; sx = e.clientX; lastStop = -1; moveStart(); kick(); } }
    if (!dragging) return; const w = el.clientWidth || 400, base = Math.round(sp0);
    // sola sürükle = ilerle. Ekran genişliği ≈ bir ağaç. Parmakla en fazla bir ağaç gidilir: sınıra yaklaşınca direnç,
    // kamera sonraki ağacı hiç geçmez (geçip geri dönmesi baş döndürüyordu)
    let off = sp0 - (e.clientX - sx) / (w * .85) - base; const a = Math.abs(off); if (a > .8) off = Math.sign(off) * Math.min(1, .8 + (a - .8) * .3);
    dragTo = clamp(base + off, -.2, stops.length - .8);
    const v = (e.clientX - lastX) / Math.max(1, now - lastXt); vx = vx * .5 + v * .5; lastX = e.clientX; lastXt = now; kick(); });
  const up = e => { if (e.pointerId !== pid) return; pid = null;
    if (insp) { if (!decided) { const r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); ray.layers.set(L1);
        const hit = ray.intersectObject(insp.obj, true).some(h => !h.object.userData.hit); ray.layers.set(0); if (!hit) leaveInspect(); } rot = false; kick(); return; }
    if (!dragging) { // kısa dokunuş: ekranın kenarı bir durak ileri/geri; ağaca dokunmak oraya gider, zaten oradaysan inceler
      if (!decided && performance.now() - t0 < 450) {
        const w = el.clientWidth || 400, xr = (e.clientX - el.getBoundingClientRect().left) / w, k = bt > 0 || btTo ? null : pick(e);
        // önce ağaç: kenarda bir ağaç varsa ona gidilir; yoksa kenar bir durak ileri/geri götürür
        if (k == null && (xr < .14 || xr > .86)) { if (bt > 0 || btTo) backFromBench(); else stepBy(xr > .5 ? 1 : -1); return; }
        if (bt > 0 || btTo) return; if (k === "b") { moveStart(); btTo = 1; btw = null; aimFrame("b"); return; }
        if (k != null) { if (k === Math.round(target) && Math.abs(pos - target) < .03 && stops[k].bz) enterInspect(stops[k]); else if (k !== Math.round(target)) { moveStart(); lastStop = -1; spring = false; tw = null; jump = null; target = k; aimFrame(k); } } }
      return; }
    dragging = false; const w = el.clientWidth || 400, base = Math.round(sp0), d = dragTo - base;
    vel = clamp(-vx * 1000 / (w * .85), -5, 5); // parmağın hızı, durak/sn (sola = ileri)
    const proj = pos + vel * .32, dir = Math.sign(Math.abs(d) > .12 ? d : vel);
    // bir durak: kısa ya da hızlı kaydırma. Birden fazla: ekranın yarısından uzun VE hızlı kaydırma (en fazla 3)
    const swept = Math.abs(d) * .85; let n = Math.max(1, Math.round(Math.abs(proj - base)));
    if (swept < .55 || Math.abs(vel) < 2.5) n = 1; else n = Math.min(n, swept > .8 ? 3 : 2);
    let k = Math.abs(d) > .12 || Math.abs(vel) > .9 ? dir * n : 0;
    target = clamp(base + k, 0, stops.length - 1);
    // hedef hiçbir zaman kameranın gerisinde kalmaz (ileri giderken geri dönme yok)
    if (k && Math.sign(target - pos) === -Math.sign(k) && Math.abs(target - pos) > .01) target = clamp(Math.round(pos + Math.sign(k) * .5), 0, stops.length - 1);
    aimFrame(target);
    // yay hedefi aşmasın: parmak hızı kalan yola göre sınırlanır
    { const dist = target - pos; if (Math.sign(vel) === Math.sign(dist)) vel = Math.sign(vel) * Math.min(Math.abs(vel), SPRING_W * Math.abs(dist)); }
    rel = null; spring = true; tw = null; kick(); };
  // yola çıkarken kartlar için yapılan geri çekilme bırakılır: sonraki kaideye yakından varılır, kartlar gelince gerekirse uzaklaşır
  // kadraj yalnızca hedef belli olunca (bırakınca ya da dokununca) değişir; sürüklemeye başlarken kamera ileri-geri oynamaz
  function moveStart() { kick(); api.onMove?.(); }
  function stepBy(d) { const k = clamp(Math.round(target) + d, 0, stops.length - 1); if (k === Math.round(target) && Math.abs(pos - target) < .03) return;
    moveStart(); lastStop = -1; spring = false; tw = null; jump = null; target = k; aimFrame(k); }
  function backFromBench() { if (!btTo && !bt) return; moveStart(); btTo = 0; btw = null; aimFrame(0); }
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);

  /* Serbest alan: başlığın altı ile kartların üstü arası. Görüntü merkezi bu alanın ortasına, ağaç da alana sığacak kadar uzağa. */
  const fr = { top: .15, bot: .7, off: .11, back: 0, toOff: .11, toBack: 0 };
  const frCache = {}; // durak -> o durağın kartlarına göre kadraj (bir kez görülünce)
  const fit = (top, bot) => { const free = Math.max(.15, bot - top), mid = (top + bot) / 2; return { off: clamp(.5 - mid, -.1, .3), back: clamp((.5 / free - 1) * 1.9, 0, 1.6) }; };
  function frameFor(top, bot, noCache, snap) { const f = fit(top, bot); fr.toOff = f.off; fr.toBack = f.back; if (snap) { fr.off = f.off; fr.back = f.back; applyOffset(); dirty = true; }
    if (noCache) { kick(); return; } fr.top = top;
    const key = bench && btTo ? "b" : Math.round(target); if (!dragging && Math.abs(pos - target) < .03 && bt === btTo) frCache[key] = f; kick(); }
  // yola çıkarken: hedefin kadrajı biliniyorsa o, bilinmiyorsa kısa kart kadrajı (yakın). Kartlar gelince gerekirse uzaklaşır.
  function aimFrame(key) {
    let f = null; if (key !== -1) { const r = api.frameOf?.(key === "b" ? stops.length : key); if (r) f = fit(r[0], r[1]); } // kartlar önceden ölçülür
    f = f || frCache[key] || { off: fit(fr.top, .69).off, back: 0 }; fr.toOff = f.off; fr.toBack = f.back; kick(); }
  function applyOffset() { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; cam.setViewOffset(w, h, 0, h * fr.off, w, h); cam.updateProjectionMatrix(); }
  let bd = false;
  function drawBackdrop() { fr.off = fr.toOff; fr.back = fr.toBack; applyOffset(); captureBackground(); showMat.uniforms.m.value = 1; renderer.setRenderTarget(null); pass(showMat, null); }
  // başka sayfa açılırken süren hareket beklemez: kamera hemen hedefine konur, dönünce hareket bitmiş olur
  function finishMotion() {
    dragging = false; spring = false; tw = null; jump = null; vel = 0;
    if (btTo === 0 && pendGo != null) { target = pendGo; pendGo = null; }
    bt = btTo; btw = null; pos = target = clamp(Math.round(target), 0, stops.length - 1); fr.off = fr.toOff; fr.back = fr.toBack;
    api.onPos?.(pos);
    if (btDone !== btTo) { btDone = btTo; if (btTo) { api.onStop?.(stops.length); return; } }
    if (btTo === 0 && lastStop !== target) { lastStop = target; settle(); }
  }
  function dropInspect() { if (!insp) return; const I = insp; setLayer(I.obj, 0); I.home.parent.add(I.obj); I.obj.position.copy(I.home.pos); I.obj.quaternion.copy(I.home.quat); I.obj.scale.copy(I.home.scale); insp = null; api.onInspect?.(false); }
  const szV = new THREE.Vector2();
  function resize() { if (bd) { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.getSize(szV); if (szV.x !== w || szV.y !== h) renderer.setSize(w, h, false); cam.aspect = w / h; applyOffset(); drawBackdrop(); return; } const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.getSize(szV); if (szV.x !== w || szV.y !== h) renderer.setSize(w, h, false); cam.aspect = w / h;
    applyOffset(); if (insp) { const o = insp.obj; setLayer(o, L1); captureBackground(); } dirty = true; kick(); }
  addEventListener("resize", resize);

  let sig = "";
  function sync() {
    const s2 = api.season(); const list = api.stops(); applyWeatherCode(); hwMove = true; snowShadowLater();
    const nsig = s2 + (SKY.snowy ? "*" : "") + "|" + list.map(x => x.kind + x.id + (x.sp?.id || "") + (x.phase || "") + (x.n || "") + (x.t?.look ? JSON.stringify(x.t.look) : "") + (x.t?.model ? JSON.stringify(x.t.model) : "")).join(",");
    if (s2 !== season) { season = s2; M = materials(season); world.clear(); buildStatic(); }
    if (nsig !== sig) { const first = !sig, nT = list.filter(x => x.kind !== "c").length, wantB = btTo === 1 || (first && Math.round(pos) === nT + 1); sig = nsig; buildStops(list);
      if (bench && (wantB || btTo)) { pos = target = 0; bt = btTo = btDone = 1; } else { bt = btTo = 0; btDone = 0; target = pos = clamp(Math.round(pos), 0, stops.length - 1); }
      lastStop = -1; }
    applyWeather(); dirty = true; kick();
  }
  buildStatic(); sync(); resize();
  // gerçekçi varlıklar (GLB) arkadan yüklenir; gelince sahne aynı yerleşimle yeniden kurulur. Yüklenemeyen varlığın yerine eski model kalır.
  loadAssets().then(n => { if (!n) return; world.clear(); buildStatic(); sig = ""; sync(); shadowAt = -1; dirty = true; kick(); }).catch(e => console.error("varlık kurulumu", e));
  kick();
  const wTimer = setInterval(() => { if (running) applyWeather(); }, 5 * 60e3);
  const hTimer = setInterval(() => { const n = Date.now(); fx.stepAccum(wst, (n - (wst.t || n)) / 36e5, api.weather() || {}); wst.t = n; saveW(); if (wst.snow > .002) snowShadowLater(); hwMove = true; kick(); }, 60e3);
  const onVis = () => { if (document.visibilityState === "visible") { fx.catchUp(wst, Date.now(), api.weather() || {}); saveW(); hwMove = true; kick(); } };
  document.addEventListener("visibilitychange", onVis);

  return {
    setFrame(top, bot, noCache, snap) { frameFor(top, bot, noCache, snap); },
    // Takvim, Türler, Ayarlar açıkken: bahçenin o anki karesi bulanık çizilir ve sahne durur (pil harcamaz)
    backdrop(on) {
      if (on) { dropInspect(); finishMotion(); bd = true; running = true; drawBackdrop(); running = false; return; }
      if (!bd) return; bd = false; running = true; dirty = true; resize(); kick(); }, sync, go(i, o) { if (insp) return; if (o?.instant) { dropInspect(); this.go(i); finishMotion(); fr.off = fr.toOff; fr.back = fr.toBack; dirty = true; kick(); return; } aimFrame(bench && i >= stops.length ? "b" : clamp(i, 0, stops.length - 1)); if (bench && i >= stops.length) { if (Math.round(target) === 0 && Math.abs(pos) < .03) { btTo = 1; btw = null; kick(); } else { pendGo = null; target = 0; lastStop = -1; spring = false; tw = null; jump = null; kick(); } return; }
      if (bt > 0 || btTo) { pendGo = clamp(i, 0, stops.length - 1); btTo = 0; btw = null; kick(); return; } lastStop = -1; spring = false; tw = null; jump = null; target = clamp(i, 0, stops.length - 1); kick(); },
    setFront, hasBench: () => !!bench, pickAt: (x, y) => pick({ clientX: x, clientY: y }), probe(s, l, y = .6) { placeCam(); const v = at(s).addScaledVector(nrm(s), l); v.y = y; v.project(cam); const r = el.getBoundingClientRect(); return [Math.round(r.left + (v.x + 1) / 2 * r.width), Math.round(r.top + (1 - v.y) / 2 * r.height)]; }, inspect(on) { const st = stops[Math.round(pos)]; if (on && st && Math.abs(pos - target) < .03) enterInspect(st); if (!on) leaveInspect(); }, get inspecting() { return !!insp; }, get stop() { return Math.round(target); }, count: () => stops.length,
    pause() { running = false; }, resume() { if (running || bd) return; running = true; dirty = true; resize(); kick(); },
    render() { if (insp) return drawInspect(); placeCam(); drawScene(); },
    setDof(on) { dof.on = !!on; dirty = true; kick(); },
    screenOf(k) { const st = k === stops.length ? bench : stops[k], o = st && (st.bz || st.g); if (!o) return null; placeCam(); const v = new THREE.Vector3(); o.getWorldPosition(v); v.y += st.bz ? .25 : .1; v.project(cam); const r = el.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    look: k => stops[k]?.look?.toArray(),
    peek(p) { const o = pos; pos = p; placeCam(); drawScene(); pos = o; }, camera: () => cam, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, el: +SKY.el.toFixed(3), night: SKY.night, fog: scene.fog ? "#" + scene.fog.color.getHexString() + " " + scene.fog.density.toFixed(3) : null }), dbg: () => ({ fr: [+fr.toOff.toFixed(3), +fr.toBack.toFixed(3)], bt, btTo, pos, target, dragTo, vx, dragging, looping, ry: insp ? insp.ry : null }),
    dispose() { running = false; clearInterval(wTimer); clearInterval(hTimer); document.removeEventListener("visibilitychange", onVis); renderer.dispose(); el.remove(); },
  };
}
