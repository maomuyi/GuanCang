const shell = [
  "/",
  "/index.html",
  "/logo.png",
  ...[0, 1, 2].flatMap((i) =>
    [0, 1, 2].map((j) => "/preview-" + i + "-" + j + ".png"),
  ),
  "/cover-0.jpg",
  "/cover-1.jpg",
  "/cover-2.jpg",
  "/editorial.css",
  "/motion.css",
  "/motion.js",
  "/studio.js",
  "/detail.js",
  "/workshop.js",
  "/detail.css",
];
const cacheName = "wukong-shell-v6";
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell))),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    !shell.includes(u.pathname)
  )
    return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(e.request);
        if (response.ok)
          await cache.put(u.pathname, response.clone()).catch(() => {});
        return response;
      } catch {
        return (await cache.match(u.pathname)) || Response.error();
      }
    })(),
  );
});
