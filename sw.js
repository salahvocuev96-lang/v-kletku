const cache = "v-kletku-006";
const files = [
  "./",
  "./index.html",
  "./paper.css",
  "./diary.js",
  "./water.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./caveat-cyrillic-600-normal.woff2",
  "./caveat-latin-600-normal.woff2",
].map((f) => new URL(f, self.registration.scope).href);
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
            .filter((k) => k.startsWith("v-kletku-") && k !== cache)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    !url.href.startsWith(self.registration.scope) ||
    e.request.method !== "GET"
  )
    return;
  url.search = "";
  url.hash = "";
  if (!files.includes(url.href)) return;
  e.respondWith(
    caches
      .open(cache)
      .then(async (c) => (await c.match(url.href)) || fetch(e.request)),
  );
});

