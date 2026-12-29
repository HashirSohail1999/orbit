const CACHE = "orbit-shell-059-following";
const paths = [
  "/",
  "/styles.css",
  "/fonts/Inter.woff2",
  "/recurrence.js",
  "/app.js",
  "/192.png",
  "/512.png",
  "/manifest.webmanifest",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(paths);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    u = new URL(req.url);
  if (
    u.origin !== location.origin ||
    req.method !== "GET" ||
    !paths.includes(u.pathname)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(req);
        if (response.ok && !response.redirected)
          await cache.put(u.pathname, response.clone());
        return response;
      } catch {
        return (await cache.match(u.pathname)) || Response.error();
      }
    })(),
  );
});
