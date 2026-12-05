const cache = "guancang-web-v1",
  files = [
    "./",
    "./index.html",
    "./style.css",
    "./data.js",
    "./app.js",
    "./logo.svg",
    "./icon.png",
    "./app.webmanifest",
  ];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cache)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("guancang-web-") && k !== cache)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    files.some(
      (f) => new URL(f, self.registration.scope).href === e.request.url,
    )
  )
    e.respondWith(
      fetch(e.request)
        .then(async (r) => {
          if (r.ok) await (await caches.open(cache)).put(e.request, r.clone());
          return r;
        })
        .catch(() => caches.match(e.request)),
    );
});
