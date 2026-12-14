// bonsai-push — Bonsai uygulaması için bildirim sunucusu (Cloudflare Worker)
//
// Gerekenler (Cloudflare panelinden):
//   • KV bağlantısı: değişken adı SUBS
//   • Zamanlayıcı (Cron Trigger): "0 * * * *"  → her saat başı çalışır
// Gizli anahtar girmek gerekmez: VAPID anahtarları ilk istekte üretilip KV'de saklanır.
//
// Uç noktalar:
//   GET  /vapid             → { key }  uygulamanın abone olurken kullandığı açık anahtar
//   POST /sub     {sub, profile}  → aboneliği ve ağaç özetini kaydeder
//   POST /unsub   {endpoint}
//   POST /test    {endpoint}      → hemen deneme bildirimi yollar
//   POST /preview {endpoint}      → şu an sabah/akşam bildirimi gitse ne yazacağını döndürür

const SUBJECT = "https://leroneth.github.io/bonsai/";
const MAX_SUBS = 20;
const enc = new TextEncoder();

/* ---------- yardımcılar ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), data));
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "content-type" };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "content-type": "application/json" } });

/* ---------- VAPID ---------- */
async function vapid(env) {
  let v = await env.SUBS.get("vapid", "json");
  if (!v) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    v = { priv: await crypto.subtle.exportKey("jwk", kp.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)) };
    await env.SUBS.put("vapid", JSON.stringify(v));
  }
  return v;
}
async function vapidHeader(env, endpoint) {
  const v = await vapid(env), aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })));
  const key = await crypto.subtle.importKey("jwk", v.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${v.pub}`;
}

/* ---------- Web Push şifreleme (RFC 8291, aes128gcm) ---------- */
async function encrypt(sub, text) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const prkKey = await hmac(auth, shared);
  const ikm = (await hmac(prkKey, cat(enc.encode("WebPush: info\0"), ua, asPub, new Uint8Array([1])))).slice(0, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
async function push(env, sub, msg) {
  const body = await encrypt(sub, JSON.stringify(msg));
  const r = await fetch(sub.endpoint, { method: "POST", body, headers: {
    Authorization: await vapidHeader(env, sub.endpoint), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "43200", Urgency: "high" } });
  return r.status;
}

/* ---------- hava ---------- */
async function weather(lat, lon) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration&hourly=temperature_2m&past_days=14&forecast_days=3&timezone=auto`;
  const r = await fetch(u); if (!r.ok) throw new Error("hava " + r.status); return r.json();
}
const isoUTC = d => d.toISOString().slice(0, 10);
const T = v => (Math.round(v) < 0 ? "−" : "") + Math.abs(Math.round(v));
// Bildirim: iOS zaten uygulama adını ("from Bonsai") gösterir; başlık bilginin kendisi olsun, gövde başlığı tekrar etmesin.
const msgOf = (parts, tag) => parts.length ? { title: parts[0].t, body: [parts[0].b, ...parts.slice(1).map(x => x.f)].join(" "), tag } : null;
const list = a => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " ve " + a[a.length - 1];

/* ---------- mesajlar ----------
   profile.items: { n, k: "t"|"c", place, min, f, dm[12], thr, lw, wd, cd, maple, dome } */
function compose(p, w, now = Date.now()) {
  const off = w.utc_offset_seconds * 1000, local = new Date(now + off), hour = local.getUTCHours(), today = isoUTC(local);
  const d = w.daily, i0 = d.time.indexOf(today), out = { hour, today, morning: null, evening: null };
  if (i0 < 0) return out;
  const outs = p.items.filter(x => x.place !== "in");
  // Bu gece: şimdiden yarın 10:00'a kadar saatlik en düşük
  const h = w.hourly, tStart = new Date(now + off).toISOString().slice(0, 13), tEnd = d.time[i0 + 1] + "T10";
  const night = h.time.map((t, i) => [t, h.temperature_2m[i]]).filter(([t]) => t.slice(0, 13) >= tStart && t.slice(0, 13) <= tEnd).map(([, v]) => v);
  const tonight = night.length ? Math.min(...night) : d.temperature_2m_min[i0 + 1];
  // akşam
  const ev = [], frost = outs.filter(x => tonight < x.min);
  const care = "Saksıyı rüzgârsız bir köşeye al, yere indir, etrafını sar; ısıtılan bir odaya alma.";
  if (frost.length) ev.push({ t: `Bu gece ${T(tonight)}°C`, b: `Korumaya al: ${list(frost.map(x => x.n))}. ${care}`, f: `Bu gece ${T(tonight)}°C: ${list(frost.map(x => x.n))} korumaya al. ${care}` });
  const tmx = d.temperature_2m_max[i0 + 1];
  if (tmx >= 32 && outs.length) ev.push({ t: `Yarın ${T(tmx)}°C`, b: "Sabah erken toprağa bak, öğleden sonra yine kontrol et.", f: `Yarın ${T(tmx)}°C: sabah erken bak, öğleden sonra yine kontrol et.` });
  out.evening = msgOf(ev, "aksam");
  // sabah
  const mo = [], mx = d.temperature_2m_max[i0];
  if (mx >= 32 && outs.length) { const mp = outs.filter(x => x.maple).map(x => x.n); const sh = mp.length ? " " + list(mp) + " için öğleden sonra gölge." : ""; mo.push({ t: `Bugün ${T(mx)}°C`, b: `Sabah ve öğleden sonra toprağa bak.${sh}`, f: `Bugün ${T(mx)}°C: sabah ve öğleden sonra toprağa bak.${sh}` }); }
  if (p.water !== false) {
    const dry = p.items.filter(x => x.k === "t" && x.lw && ratio(x, d, i0, now, off) >= .85).map(x => x.n);
    if (dry.length) mo.push({ t: `Kurumuş olabilir: ${list(dry)}`, b: "Toprağa parmakla bak, kuruysa sula.", f: `Kurumuş olabilir: ${list(dry)}. Toprağa parmakla bak, kuruysa sula.` });
  }
  const cut = p.items.filter(x => x.k === "c" && x.cd && x.cd <= today).map(x => x.n);
  if (cut.length) mo.push({ t: "Çeliklere bak", b: `${list(cut)}: toprağı kontrol etme zamanı.`, f: `Çelikler: ${list(cut)} için toprağa bakma zamanı.` });
  const wire = p.items.filter(x => x.wd && x.wd <= today).map(x => x.n);
  if (wire.length) mo.push({ t: `Teli kontrol et: ${list(wire)}`, b: "Kabuğa gömülmeye başladıysa sök.", f: `Teli kontrol et: ${list(wire)}.` });
  out.morning = msgOf(mo, "sabah");
  return out;
}
// Son sulamadan beri buharlaşma × ağaç katsayısı, öğrenilmiş eşiğe oranı (uygulamadaki hesabın aynısı)
function ratio(x, d, i0, now, off) {
  const lwLocal = new Date(x.lw + off), lwDay = isoUTC(lwLocal), j = d.time.indexOf(lwDay);
  if (j < 0) return 1; // 14 günden eski: kesin bak
  const nowH = new Date(now + off).getUTCHours() + new Date(now + off).getUTCMinutes() / 60, lwH = lwLocal.getUTCHours() + lwLocal.getUTCMinutes() / 60;
  let sum = 0;
  for (let i = j; i <= i0; i++) {
    const m = +d.time[i].slice(5, 7) - 1; let e = x.place === "in" ? 1 : d.et0_fao_evapotranspiration[i]; if (e == null) continue;
    if (x.place === "balcony") e *= .75;
    const a = i === j ? lwH : 0, b = i === i0 ? nowH : 24;
    sum += e * x.f * (x.dm?.[m] ?? 1) * Math.max(0, b - a) / 24;
    if (x.place === "out" && i !== j && i !== i0 && d.precipitation_sum[i] >= 10) sum *= .5;
  }
  return sum / (x.thr || 4);
}

/* ---------- zamanlanmış çalışma ---------- */
async function runAll(env, now = Date.now()) {
  const keys = (await env.SUBS.list({ prefix: "s:" })).keys, cache = {};
  for (const { name } of keys) {
    const rec = await env.SUBS.get(name, "json"); if (!rec?.p?.lat) continue;
    const k = rec.p.lat.toFixed(2) + "," + rec.p.lon.toFixed(2);
    try { cache[k] = cache[k] || await weather(rec.p.lat, rec.p.lon); } catch (e) { continue; }
    const c = compose(rec.p, cache[k], now), hours = rec.p.hours || { morning: 9, evening: 19 }; rec.sent = rec.sent || {};
    const todo = [];
    if (c.hour === hours.morning && c.morning && rec.sent.m !== c.today) { todo.push(c.morning); rec.sent.m = c.today; }
    if (c.hour === hours.evening && c.evening && rec.sent.e !== c.today) { todo.push(c.evening); rec.sent.e = c.today; }
    if (!todo.length) continue;
    const msg = todo.length === 1 ? todo[0] : { title: todo[0].title, body: todo[0].body + " " + todo.slice(1).map(t => t.title + ": " + t.body).join(" "), tag: "bonsai" };
    const s = await push(env, rec.sub, { ...msg, url: "./#bugun" });
    if (s === 404 || s === 410) { await env.SUBS.delete(name); continue; }
    await env.SUBS.put(name, JSON.stringify(rec));
  }
}

export default {
  async fetch(req, env) {
    try { if (!env.SUBS) return json({ error: "KV bağlantısı yok: Worker → Settings → Bindings'te SUBS adıyla KV ekle" }, 500); return await handle(req, env); }
    catch (e) { return json({ error: "sunucu hatası: " + (e.message || e) }, 500); }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(runAll(env)); },
};
async function handle(req, env) {
  {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname === "/vapid") return json({ key: (await vapid(env)).pub });
    if (req.method !== "POST") return json({ ok: true, name: "bonsai-push" });
    const txt = await req.text(); if (txt.length > 30000) return json({ error: "büyük" }, 413);
    let b; try { b = JSON.parse(txt); } catch (e) { return json({ error: "json" }, 400); }
    const endpoint = b.sub?.endpoint || b.endpoint; if (!endpoint || !/^https:\/\//.test(endpoint)) return json({ error: "endpoint" }, 400);
    const id = "s:" + await sha(endpoint);
    if (url.pathname === "/sub") {
      if (!b.sub?.keys?.p256dh || !b.sub?.keys?.auth || !b.profile) return json({ error: "eksik" }, 400);
      const old = await env.SUBS.get(id, "json");
      if (!old && (await env.SUBS.list({ prefix: "s:" })).keys.length >= MAX_SUBS) return json({ error: "dolu" }, 429);
      await env.SUBS.put(id, JSON.stringify({ sub: b.sub, p: b.profile, sent: old?.sent || {}, at: Date.now() }));
      return json({ ok: true });
    }
    const rec = await env.SUBS.get(id, "json"); if (!rec) return json({ error: "abonelik yok" }, 404);
    if (url.pathname === "/unsub") { await env.SUBS.delete(id); return json({ ok: true }); }
    if (url.pathname === "/test") return json({ status: await push(env, rec.sub, { title: "Bildirimler çalışıyor", body: "Don, sıcak ve sulama uyarıları buraya gelecek.", tag: "test", url: "./#bugun" }) });
    if (url.pathname === "/preview") { const c = compose(rec.p, await weather(rec.p.lat, rec.p.lon)); return json(c); }
    return json({ error: "bilinmeyen" }, 404);
  }
}
