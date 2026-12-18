// Önce ağ, olmazsa önbellek: güncellemeler hemen gelir, internet yokken de açılır.
// Sürüm: her yayında artır (bonsai-v36…). Önbellek tek ve sabit adlı: eski sürümlerin kopyaları birikmez,
// bağlantı takılınca bulunan kopya hep en son sürümdür (eskiden en eski kopya, 3D'siz uygulama, açılabiliyordu).
const V = "bonsai-v36", C = "bonsai-cache";
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }))));
});
// Bildirim: sunucu (bonsai-push) şifreli { title, body, tag, url } gönderir.
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (er) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Ağaçlarına bak", {
    body: d.body || "Bugün ağaçlarına bakman gereken bir şey var.", tag: d.tag || "bonsai",
    icon: "icon-192.png", badge: "icon-192.png", data: { url: d.url || "./#bugun" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ("focus" in c) { if ("navigate" in c) c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
