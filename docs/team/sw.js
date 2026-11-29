/* Korb Mobility: the old Transfer Team service worker removes itself (old app retired 29.11.2026). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url.replace(/\/team\/(index\.html)?(?=[?#]|$)/, "/team/next/"));
})()));
