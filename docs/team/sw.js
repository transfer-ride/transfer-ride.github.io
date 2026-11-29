/* © Transfer. Transfer Team offline helper: network first, the last good copy only when there is no internet.
   Only the app's own files under /team/ (no API calls, no personal data). One copy per file (query strings ignored). */
var C = "team-v2";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);
  if (u.origin !== self.location.origin || u.pathname.indexOf("/team/") !== 0 || /\.apk$/.test(u.pathname)) return;
  var key = u.origin + (u.pathname.slice(-1) === "/" ? u.pathname + "index.html" : u.pathname);
  e.respondWith(fetch(r).then(function (res) {
    if (res && res.ok && res.type === "basic") { var cp = res.clone(); caches.open(C).then(function (c) { c.put(key, cp); }); }
    return res;
  }).catch(function () {
    return caches.open(C).then(function (c) { return c.match(key); }).then(function (m) {
      if (m) return m;
      if (r.mode === "navigate") return caches.open(C).then(function (c) { return c.match(u.origin + "/team/index.html"); }).then(function (x) { return x || Response.error(); });
      return Response.error();
    });
  }));
});

// Push (29.11.2026): a message, a task or an approval that waits. The payload is end-to-end encrypted (Web Push).
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: "Transfer Team", body: e.data ? e.data.text() : "" }; }
  var url = new URL(d.url || "./", self.registration.scope).href;
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || "Transfer Team", {
      body: d.body || "", tag: d.tag || "team", renotify: true, data: { url: url },
      icon: "../assets/icon-192.png", badge: "../assets/icon-192.png", vibrate: [80, 40, 80],
    }),
    self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(function () {}) : null,
  ]));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope, hash = new URL(url).hash;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    if (self.navigator && self.navigator.clearAppBadge) self.navigator.clearAppBadge().catch(function () {});
    for (var i = 0; i < cs.length; i++) if (cs[i].url.indexOf(self.registration.scope) === 0) {
      cs[i].postMessage({ nav: hash });
      return cs[i].focus();
    }
    return self.clients.openWindow(url);
  }));
});
