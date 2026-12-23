/* havafx.js — yüzeylerde doğal hava: kar birikmesi ve ıslaklık (gölgelendirici yaması).
   Bütün sahne malzemeleri aynı paylaşılan uniform'ları kullanır; tek bir değer değişince bütün bahçe birlikte değişir.

   KULLANIM (özet; ayrıntı en altta):
     import { fx } from "./havafx.js";
     fx.patch(material, { ground?, foliage?, stick?, porous?, puddle? })   // MeshStandardMaterial / MeshPhysicalMaterial (instanced de olur)
     fx.renderSnowShadow(renderer, scene, box3)                           // sahne kurulunca / değişince bir kez: yukarıdan derinlik → saçak altı, ağaç altı kar almaz
     fx.stepAccum(state, hours, wx)                                       // {snow, wet} birikim modeli (saat cinsinden)
     fx.sync(state, dtSec)                                                // uniform'ları duruma yumuşakça yaklaştırır; true dönerse yeniden çiz
   Birimler metre, Y yukarı. three r187. */
import * as THREE from "./three.min.js";

/* ---------- döşenebilir gürültü dokusu (paylaşılan; zemin.js de kullanır) ---------- */
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// P×P kafesli, kenarları birleşen değer gürültüsü
export function tileNoise(P, seed) {
  const r = rngOf(seed), L = new Float32Array(P * P); for (let i = 0; i < L.length; i++) L[i] = r();
  return (x, y) => { // x, y kafes biriminde
    const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi; xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const a = L[y0 * P + x0], b = L[y0 * P + x1], c = L[y1 * P + x0], d = L[y1 * P + x1];
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
}
// u, v ∈ [0,1) döşenir; P0 temel kafes, oktav başına iki katı
export function tileFbm(P0, oct, seed) {
  const ns = []; for (let o = 0; o < oct; o++) ns.push(tileNoise(P0 << o, seed + o * 101));
  return (u, v) => { let s = 0, a = .5, n = 0; for (let o = 0; o < oct; o++) { const P = P0 << o; s += a * ns[o](u * P, v * P); n += a; a *= .5; } return s / n; };
}
function stretch(arr, stride, off, n) { // kanalı 0..1 aralığına yay (eşikler öngörülebilir olsun)
  let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const v = arr[i * stride + off]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 1 / Math.max(1e-6, hi - lo); for (let i = 0; i < n; i++) arr[i * stride + off] = (arr[i * stride + off] - lo) * k;
}
export function dataTex(data, w, h, srgb = false) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}
let NOISE = null;
// R: ~1.8 m lekeler, G: ~0.9 m, B: ~0.23 m, A: ~0.45 m (dünyada 7.3 m'de bir döşenir: uv = xz * .137)
export function noiseTexture() {
  if (NOISE) return NOISE;
  const N = 256, f = new Float32Array(N * N * 4), ch = [tileFbm(4, 3, 11), tileFbm(8, 3, 23), tileFbm(32, 2, 37), tileFbm(16, 3, 51)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, i = (y * N + x) * 4; for (let c = 0; c < 4; c++) f[i + c] = ch[c](u, v); }
  for (let c = 0; c < 4; c++) stretch(f, 4, c, N * N);
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < d.length; i++) d[i] = Math.round(f[i] * 255);
  NOISE = dataTex(d, N, N); return NOISE;
}

/* ---------- paylaşılan uniform'lar ---------- */
const uniforms = {
  uSnow: { value: 0 }, // 0..1 kar birikimi (1 ≈ 15 cm, her yer beyaz)
  uWet: { value: 0 }, // 0..1 ıslaklık
  uHfxNoise: { value: null },
  uHfxDepth: { value: null }, // yukarıdan derinlik (renderSnowShadow)
  uHfxDepthMat: { value: new THREE.Matrix4() },
  uHfxDepthP: { value: new THREE.Vector4(0, 0, 1, 0) }, // x: açık mı, y: near, z: far-near, w: kamera yüksekliği
  uHfxDepthJ: { value: new THREE.Vector2(0, 0) }, // yumuşak kenar için örnek kaydırma (uv)
  uHfxSky: { value: new THREE.Color(.55, .62, .72) }, // ıslak yüzey/su birikintisinde yansıyan gök rengi (doğrusal)
};

const VERT_HEAD = /* glsl */`
varying vec3 vHfxW;
#ifdef HFX_GROUND
uniform float uSnow; uniform sampler2D uHfxNoise;
#endif
`;
const VERT_BODY = /* glsl */`
{
  #ifdef HFX_GROUND
  { vec4 hw = modelMatrix * vec4(transformed, 1.0); // kar kalınlaştıkça zemin hafifçe yükselir (taş dipleri, çakıl gömülür)
    transformed.y += uSnow * uSnow * .045 * (.7 + .6 * texture2D(uHfxNoise, hw.xz * .137).r); }
  #endif
  vec4 hfxW4 = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
  hfxW4 = batchingMatrix * hfxW4;
  #endif
  #ifdef USE_INSTANCING
  hfxW4 = instanceMatrix * hfxW4;
  #endif
  vHfxW = (modelMatrix * hfxW4).xyz;
}
`;
const FRAG_HEAD = /* glsl */`
uniform float uSnow; uniform float uWet;
uniform sampler2D uHfxNoise; uniform sampler2DShadow uHfxDepth;
uniform mat4 uHfxDepthMat; uniform vec4 uHfxDepthP; uniform vec2 uHfxDepthJ; uniform vec3 uHfxSky;
varying vec3 vHfxW;
// donanım PCF: 1 = açık (yüzey, üstündeki her şeyden yüksekte)
float hfxSee(vec2 uv, float r) { return texture(uHfxDepth, vec3(uv, r)); }
`;
const FRAG_MAIN = /* glsl */`
  float hfxStick = HFX_STICK; float hfxRidge = .5; float hfxPuddle = HFX_PUDDLE; float hfxPorous = HFX_POROUS; float hfxPd = 0.; float hfxWetL = 0.;
`;
// normal haritasından sonra, ışıktan önce: albedo, pürüzlülük ve normal burada değişir
const FRAG_BODY = /* glsl */`
#ifdef HFX
if (uSnow + uWet > .002) {
  vec3 hN = normalize((vec4(normal, 0.) * viewMatrix).xyz);
  vec3 hG = normalize((vec4(nonPerturbedNormal, 0.) * viewMatrix).xyz);
  vec4 hA = texture2D(uHfxNoise, vHfxW.xz * .137);
  vec4 hB = texture2D(uHfxNoise, vHfxW.zx * .43 + vec2(.31, .77));
  // korunaklılık: yukarıda bir şey varsa (saçak, ağaç tacı, tabla) kar az ya da hiç
  float hOpen = 1.;
  if (uHfxDepthP.x > .5 && uSnow > .001) {
    vec4 hc = uHfxDepthMat * vec4(vHfxW, 1.);
    vec2 huv = hc.xy * .5 + .5;
    if (huv.x > 0. && huv.x < 1. && huv.y > 0. && huv.y < 1.) {
      float hb = .07 + .22 * (1. - clamp(hG.y, 0., 1.));
      float hr = clamp((uHfxDepthP.w - vHfxW.y - hb - uHfxDepthP.y) / uHfxDepthP.z, 0., 1.);
      // kar açılı düşer ve savrulur: dar saçak/tabla kenarı korumaz. Nokta ancak ~18 cm çevresi de örtülüyse korunaklı sayılır
      vec2 hj = normalize(hB.ba - .5 + 1e-3) * uHfxDepthJ, hk = vec2(-hj.y, hj.x);
      float ht = max(max(hfxSee(huv + hj, hr), hfxSee(huv - hj, hr)), max(hfxSee(huv + hk, hr), hfxSee(huv - hk, hr)));
      float ho = hfxSee(huv, hr) * .4 + ht * .6;
      hOpen = .05 + .95 * smoothstep(0., 1., ho);
    }
  }
  // ---- kar ----
  float hS = uSnow * hOpen;
  #ifdef HFX_FOLIAGE
  float hFace = smoothstep(-.15, .55, hN.y);
  #else
  float hFace = smoothstep(.28, .8, min(hN.y, hG.y + .12));
  #endif
  float hHi = smoothstep(.2, 1.4, vHfxW.y); // yüksek, açık, soğuk yüzeyler (tabla, çatı, duvar başı) önce tutar
  float hAmt = hS * (.45 + .8 * hfxStick + .45 * hHi) * hFace * 1.6;
  // yamalar: kalınlaştıkça birleşir
  float hPat = smoothstep(.18, .82, hA.r * .55 + hB.g * .3 + hA.b * .15);
  float hT = hPat * .9 + .04;
  float hPatch = smoothstep(hT, hT + .08, hAmt);
  // serpinti: ince, yarı saydam toz kar; çukurlarda (tırmık oluğu) daha çok, sırt üstlerinde az
  float hDust = smoothstep(.02, .3, hAmt) * (.45 + .55 * hB.b) * mix(1.15, .5, hfxRidge) * .62;
  float hCov = max(hPatch, hDust);
  vec3 hSc = vec3(.84, .875, .92) * (.94 + .09 * hB.r + .04 * hA.a);
  diffuseColor.rgb = mix(diffuseColor.rgb, hSc, hCov);
  roughnessFactor = mix(roughnessFactor, .74, hCov);
  metalnessFactor = mix(metalnessFactor, 0., hCov);
  normal = normalize(mix(normal, nonPerturbedNormal, hPatch * smoothstep(.3, .85, hS))); // kalın kar ayrıntıyı örter
  // kar yüzeyinde yumuşak savrulma dalgaları (gürültüden sahte eğim)
  normal = normalize(normal + (viewMatrix * vec4((hA.a - .5) * .22 + (hB.r - .5) * .12, 0., (hA.g - .5) * .22 + (hB.a - .5) * .12, 0.)).xyz * hPatch * hFace);
  // ---- ıslaklık: önce açık/yüksek noktalar kurur, çukurlar en son ----
  float hDry = hA.g * .55 + hB.r * .45;
  float hW = smoothstep(hDry - .12, hDry + .12, uWet * 1.25 - .1);
  hW *= mix(.55, 1., smoothstep(-.2, .7, hN.y)) * (1. - hCov);
  diffuseColor.rgb *= 1. - hW * (.22 + .26 * hfxPorous);
  roughnessFactor = mix(roughnessFactor, roughnessFactor * .42 + .07, hW);
  #ifdef HFX_GROUND
  float hP = smoothstep(.6, .68, hA.r * .62 + hB.a * .38 + (uWet - .8) * .6 + (.5 - hfxRidge) * .3) * smoothstep(.5, .85, uWet) * hfxPuddle * (1. - hCov); // birikinti: çukurlarda ve tırmık oluklarında
  diffuseColor.rgb *= 1. - .38 * hP;
  roughnessFactor = mix(roughnessFactor, .05, hP);
  normal = normalize(mix(normal, nonPerturbedNormal, hP));
  hfxPd = hP;
  #endif
  hfxWetL = hW;
}
#endif
`;
// ışıktan sonra: ıslak yüzey ve birikinti gökyüzünü yansıtır (ortam haritası yok; ucuz Fresnel)
const FRAG_POST = /* glsl */`
#ifdef HFX
if (hfxPd + hfxWetL > .001) {
  float hNV = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
  float hF = .03 + .97 * pow(1. - hNV, 5.);
  outgoingLight += uHfxSky * hF * (hfxPd * .9 + hfxWetL * .12);
}
#endif
`;

const f2 = v => (+v).toFixed(3);
function patch(mat, o = {}) {
  if (Array.isArray(mat)) { mat.forEach(m => patch(m, o)); return mat; }
  if (!mat || mat.userData.hfx) return mat;
  if (!mat.isMeshStandardMaterial) { console.warn("havafx: yalnız MeshStandard/Physical yamalanır", mat.type); return mat; }
  uniforms.uHfxNoise.value = noiseTexture();
  const stick = o.stick ?? (o.ground ? .45 : o.foliage ? .75 : .55), porous = o.porous ?? (o.foliage ? .2 : .7), puddle = o.puddle ?? (o.ground ? 1 : 0);
  mat.defines = Object.assign({}, mat.defines, { HFX: "", HFX_STICK: f2(stick), HFX_POROUS: f2(porous), HFX_PUDDLE: f2(puddle) });
  if (o.ground) mat.defines.HFX_GROUND = ""; if (o.foliage) mat.defines.HFX_FOLIAGE = "";
  const key = `|hfx${o.ground ? "g" : ""}${o.foliage ? "f" : ""}${f2(stick)}${f2(porous)}${f2(puddle)}`;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey; mat.userData.hfx = { ...o };
  const hadPrev = prev !== THREE.Material.prototype.onBeforeCompile;
  mat.onBeforeCompile = function (sh, r) {
    if (hadPrev) prev.call(this, sh, r);
    for (const k in uniforms) sh.uniforms[k] = uniforms[k];
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace(/void main\(\)\s*\{/, m => m + "\n" + FRAG_MAIN)
      .replace("#include <emissivemap_fragment>", FRAG_BODY + "\n#include <emissivemap_fragment>")
      .replace("#include <opaque_fragment>", FRAG_POST + "\n#include <opaque_fragment>");
  };
  const baseKey = hadPrev ? (prevKey !== THREE.Material.prototype.customProgramCacheKey ? prevKey.call(mat) : prev.toString()) : "";
  mat.customProgramCacheKey = () => baseKey + key;
  mat.needsUpdate = true; return mat;
}
// sahnedeki bütün uygun malzemeleri yamala (isteğe bağlı kolaylık). sel(obj, mat) → seçenek nesnesi ya da false
function patchScene(root, sel = () => ({})) {
  root.traverse(o => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m || m.userData.hfx || !m.isMeshStandardMaterial) continue; const opt = sel(o, m); if (opt) patch(m, opt); } });
}

/* ---------- yukarıdan derinlik: neyin üstü kapalı ---------- */
let SRT = null, SCAM = null; const depthMats = new Map();
function depthMatFor(m) {
  const k = m && m.alphaTest > 0 && m.map ? m.map.uuid + m.alphaTest : "solid";
  let d = depthMats.get(k); if (!d) { d = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); if (k !== "solid") { d.map = m.map; d.alphaTest = m.alphaTest; } depthMats.set(k, d); } return d;
}
function renderSnowShadow(renderer, scene, box3, opt = {}) {
  const res = opt.res || 2048, sx = box3.max.x - box3.min.x, sz = box3.max.z - box3.min.z, top = box3.max.y + 1, rng = box3.max.y - box3.min.y + 1.2;
  const w = sx >= sz ? res : Math.max(64, Math.ceil(res * sx / sz)), h = sz >= sx ? res : Math.max(64, Math.ceil(res * sz / sx));
  if (!SRT || SRT.width !== w || SRT.height !== h) { if (SRT) { SRT.depthTexture.dispose(); SRT.dispose(); }
    SRT = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: false }); const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType; dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; SRT.depthTexture = dt; }
  const cx = (box3.min.x + box3.max.x) / 2, cz = (box3.min.z + box3.max.z) / 2;
  SCAM = SCAM || new THREE.OrthographicCamera(); Object.assign(SCAM, { left: -sx / 2, right: sx / 2, top: sz / 2, bottom: -sz / 2, near: .05, far: rng + .05 });
  SCAM.position.set(cx, top, cz); SCAM.up.set(0, 0, -1); SCAM.lookAt(cx, top - 10, cz); SCAM.updateProjectionMatrix(); SCAM.updateMatrixWorld(true);
  // geçici: parçacık, çizgi, saydam katman, gök kubbesi ve "noSnowShadow" işaretlileri gizle; kalan her şey düz derinlik malzemesiyle
  const hidden = [], swapped = [];
  scene.traverse(o => {
    if (!o.visible) return;
    if (o.isPoints || o.isLine || o.isSprite || o.userData.noSnowShadow) { o.visible = false; hidden.push(o); return; }
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every(m => !m || !m.visible || (m.transparent && !(m.alphaTest > 0) && !m.depthWrite) || m.colorWrite === false)) { o.visible = false; hidden.push(o); return; }
    if (o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere; if (bs && bs.radius * o.matrixWorld.getMaxScaleOnAxis() > 120) { o.visible = false; hidden.push(o); return; } }
    swapped.push([o, o.material]); o.material = Array.isArray(o.material) ? o.material.map(depthMatFor) : depthMatFor(o.material);
  });
  const prevRT = renderer.getRenderTarget(), sm = renderer.shadowMap.enabled, bg = scene.background, ov = scene.overrideMaterial, fog = scene.fog;
  renderer.shadowMap.enabled = false; scene.background = null; scene.overrideMaterial = null; scene.fog = null;
  renderer.setRenderTarget(SRT); renderer.clear(true, true, false); renderer.render(scene, SCAM); renderer.setRenderTarget(prevRT);
  renderer.shadowMap.enabled = sm; scene.background = bg; scene.overrideMaterial = ov; scene.fog = fog;
  for (const o of hidden) o.visible = true; for (const [o, m] of swapped) o.material = m;
  uniforms.uHfxDepth.value = SRT.depthTexture;
  uniforms.uHfxDepthMat.value.multiplyMatrices(SCAM.projectionMatrix, SCAM.matrixWorldInverse);
  uniforms.uHfxDepthP.value.set(1, SCAM.near, SCAM.far - SCAM.near, top);
  uniforms.uHfxDepthJ.value.set(.18 / sx, .18 / sz);
  return SRT.depthTexture;
}
function clearSnowShadow() { uniforms.uHfxDepthP.value.x = 0; }

/* ---------- birikim modeli ----------
   state = { snow: 0..1, wet: 0..1 }. hours: geçen gerçek süre (saat). wx: open-meteo "current" alanları
   (weather_code, temperature_2m, cloud_cover, is_day, precipitation, rain, showers, snowfall [cm]).
   Bütün oranlar saatlik; uzun aralıklar 15 dakikalık adımlarla işlenir, böylece ani sıçrama olmaz. */
const SNOW_RATE = { 71: .05, 73: .1, 75: .18, 77: .02, 85: .07, 86: .15 };
const RAIN_RATE = { 51: .5, 53: .8, 55: 1.2, 56: .8, 57: 1.2, 61: 1.2, 63: 2, 65: 3, 66: 1.5, 67: 2.5, 80: 1.5, 81: 2.5, 82: 3.5, 95: 3, 96: 3, 99: 3.5 };
const clamp01 = v => Math.max(0, Math.min(1, v));
function stepAccum(state, hours, wx = {}) {
  state.snow = clamp01(state.snow || 0); state.wet = clamp01(state.wet || 0);
  if (!(hours > 0)) return state; hours = Math.min(hours, 96);
  const code = wx.weather_code ?? wx.code ?? 0, T = wx.temperature_2m ?? wx.temp ?? 8, cloud = clamp01((wx.cloud_cover ?? 60) / 100), day = (wx.is_day ?? 1) ? 1 : 0;
  const sf = wx.snowfall, pr = wx.precipitation;
  let snowRate = SNOW_RATE[code] || 0; if (sf > 0) snowRate = Math.max(snowRate, sf / 15); // 1 birim ≈ 15 cm
  let rainRate = RAIN_RATE[code] || 0; if (!snowRate && pr > 0) rainRate = Math.max(rainRate, .6 + pr * 1.2);
  if (snowRate && T > 3) { rainRate = Math.max(rainRate, 1); snowRate = 0; } // sıcakta kar yere yağmur gibi düşer
  const fT = T <= -1 ? 1 : T <= 1.5 ? 1 - .65 * (T + 1) / 2.5 : .15; // sıfır civarında sulu kar: az birikir
  for (let left = hours; left > 1e-6;) { const h = Math.min(left, .25); left -= h;
    // kar yağışı
    if (snowRate) state.snow += snowRate * fT * h * (1.1 - state.snow) / 1.1;
    // erime: hava sıcaklığı + güneş + üstüne yağan yağmur
    let m = 0; if (state.snow > 0) { if (T > .5) m += .009 * (T - .5) + .004; if (day && T > -3) m += .016 * (1 - cloud) * (T > 0 ? 1 : .3); if (rainRate) m += .04; }
    const melt = Math.min(state.snow, m * h); state.snow -= melt;
    // ıslaklık
    if (rainRate) state.wet += rainRate * h * (1 - state.wet);
    else if (snowRate && T > 0) state.wet += .3 * h * (1 - state.wet);
    state.wet += melt * 7 * (1 - state.wet);
    if (!rainRate) { let k = T < 0 ? .12 : Math.min(.55, 1 / 6 + .02 * Math.max(T, 0) + (day ? .2 * (1 - cloud) : 0)); // kuruma: 2–6 saat
      if (state.snow > .03 && T > 0) k *= .4; // eriyen kar zemini ıslak tutar if (code === 45 || code === 48) k = state.wet > .3 ? k * .4 : -.1; // sis: hafif nem
      state.wet -= k * h; }
    state.snow = clamp01(state.snow); state.wet = clamp01(state.wet); }
  return state;
}
// ilk açılışta kayıt yoksa: şu anki havadan makul bir başlangıç
function initState(wx = {}) {
  const s = { snow: 0, wet: 0, t: Date.now() }, code = wx.weather_code ?? 0, T = wx.temperature_2m ?? 8;
  if (SNOW_RATE[code] && T <= 1.5) s.snow = .3; if (RAIN_RATE[code]) s.wet = .85; else if (SNOW_RATE[code] && T > 0) s.wet = .4; return s;
}
// uygulama yeniden açılınca: kayıttan bu yana geçen süre (en çok 48 saat) şimdiki hava ile işlenir. state.t: ms
function catchUp(state, nowMs = Date.now(), wx = {}) {
  const hrs = Math.min(48, Math.max(0, (nowMs - (state.t || nowMs)) / 36e5)); if (hrs > 0) stepAccum(state, hrs, wx); state.t = nowMs; return state;
}
// görünen değerler duruma birkaç saniyede yaklaşır (yeniden açılışta bile ani değişim yok). dtSec = Infinity → hemen
function sync(state, dtSec = 1 / 60, tau = 4) {
  const k = dtSec === Infinity ? 1 : 1 - Math.exp(-Math.max(0, dtSec) / tau); let moving = false;
  for (const [u, v] of [[uniforms.uSnow, state.snow || 0], [uniforms.uWet, state.wet || 0]]) { const d = v - u.value; if (Math.abs(d) < .0015) { if (d) { u.value = v; moving = true; } } else { u.value += d * k; moving = true; } }
  return moving;
}
function setSky(color, intensity = 1) { uniforms.uHfxSky.value.copy(color).multiplyScalar(intensity); }

export const fx = { uniforms, patch, patchScene, renderSnowShadow, clearSnowShadow, stepAccum, initState, catchUp, sync, setSky, noiseTexture };
export default fx;
