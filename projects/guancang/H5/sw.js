const cache = "guancang-web-v3",
  files = [
    "./",
    "./index.html",
    "./style.css",
    "./data.js",
    "./execution-replay.js",
    "./execution-btc-close.js",
    "./execution.js",
    "./app.js",
    "./logo.svg",
    "./icon.png",
    "./app.webmanifest",
  ];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cache)
      .then((c) => c.addAll(files.map((f) => new Request(new URL(f, self.registration.scope), {cache: "reload"}))))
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
// Keep one offline copy per asset, even when the HTML uses revision query strings.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  url.search = "";
  if (event.request.method !== "GET" ||
      !files.some((f) => new URL(f, self.registration.scope).href === url.href)) return;
  event.respondWith((async () => {
    const store = await caches.open(cache);
    let response;
    try {
      response = await fetch(event.request, { cache: "no-cache" });
    } catch {
      return (await store.match(url.href)) || Response.error();
    }
    if (response.ok) await store.put(url.href, response.clone());
    return response;
  })());
});
