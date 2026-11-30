/* © Korb Mobility. Korb Mobility Team service worker (3.0.0-202611301644): push messages + last good copy of the app's own files when offline.
   Network first; only files of this app (no API calls, no personal data). */
var C = "korb-3.0.0-202611301644";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("korb-") === 0 && k !== C; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request; if (r.method !== "GET") return;
  var u = new URL(r.url), scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin || u.pathname.indexOf(scope.pathname) !== 0) return;
  var key = u.origin + (u.pathname.slice(-1) === "/" ? u.pathname + "index.html" : u.pathname);
  e.respondWith(fetch(r).then(function (res) {
    if (res && res.ok && res.type === "basic") { var cp = res.clone(); caches.open(C).then(function (c) { c.put(key, cp); }); }
    return res;
  }).catch(function () {
    return caches.open(C).then(function (c) { return c.match(key).then(function (m) { return m || (r.mode === "navigate" ? c.match(scope.href + "index.html") : null); }); }).then(function (m) { return m || Response.error(); });
  }));
});
// Push: a message, a task or an approval waits. Links of the old app (#chat-lisa, #team …) open the same place here.
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: "Korb Mobility", body: e.data ? e.data.text() : "" }; }
  var hash = (String(d.url || "").match(/#.*$/) || [""])[0], url = self.registration.scope + hash;
  // Every new event rings and vibrates (owner 30.11.2026): never silent, its own tag per event (one with the same tag
  // replaced the last one quietly), a clear vibration, the white "K." in the status bar. The sound is the phone's own
  // notification sound – loud when the phone is loud, nothing on silent (the phone decides, by design).
  var tag = (d.tag || "team") + "-" + Date.now();
  e.waitUntil(self.registration.showNotification(d.title || "Korb Mobility", { body: d.body || "", tag: tag, renotify: true, silent: false,
    timestamp: Date.now(), data: { url: url }, icon: "icons/icon-192.png", badge: "icons/badge-96.png", vibrate: [120, 60, 120, 60, 200] }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope, hash = new URL(url).hash;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if (cs[i].url.indexOf(self.registration.scope) === 0) { cs[i].postMessage({ nav: hash }); return cs[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
