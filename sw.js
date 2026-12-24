// Receives screenshots shared from other apps, and keeps the page working offline.

const PAGES = "gg-hints-pages";
const SHARED = "gg-hints-shared";
const FILES = [
  "./",
  "./style.css",
  "./app.js",
  "./detect.js",
  "./solve.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(PAGES).then((cache) => cache.addAll(FILES)));
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function receiveShare(request) {
  const screenshot = (await request.formData()).get("screenshot");
  if (screenshot) {
    const cache = await caches.open(SHARED);
    await cache.put("screenshot", new Response(screenshot));
  }
  return Response.redirect("./?shared", 303);
}

// Prefer the network so updates show up straight away.
async function fetchPage(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (request.method === "POST" && url.pathname.endsWith("/share"))
    event.respondWith(receiveShare(request));
  else if (request.method === "GET") event.respondWith(fetchPage(request));
});
