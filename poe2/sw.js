/* PoE2 Optimizer phone app: keeps the app itself on the phone so it opens without a connection.
   The run data always comes from the network (the page keeps the last snapshot itself). */
const CACHE = "poe2-app-v6";
const SHELL = ["/poe2/", "/poe2/index.html", "/poe2/endgame.html", "/poe2/builds.html", "/poe2/manifest.webmanifest", "/poe2/icon-192.png", "/poe2/icon-512.png", "/poe2/icon-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("poe2-app-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith("/poe2/")) return;
  // the app's own files: network first (so updates arrive), the saved copy when offline
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("/poe2/index.html"))));
});
/* (23 Dec, APP-20) a run finished: the PC's message, already decrypted by the browser */
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  const url = typeof d.url === "string" && d.url.startsWith("/poe2/") ? d.url : "/poe2/";
  e.waitUntil(self.registration.showNotification(d.title || "PoE2 Optimizer", {
    body: d.body || "A run finished on your PC.", icon: "/poe2/icon-192.png", tag: d.tag || "run", data: { url } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data || {}).url || "/poe2/", location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => new URL(x.url).pathname.startsWith("/poe2/"));
    if (c) { try { await c.focus(); return await c.navigate(url); } catch (x) {} }
    return self.clients.openWindow(url);
  }));
});
