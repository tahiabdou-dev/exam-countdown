"use strict";

// Keeps a copy of the main files so the app opens offline.
// Online, the newest files are used. If you add a file to the app,
// add it to FILES and change v1 to v2.
const PREFIX = "exam-countdown-";
const CACHE = `${PREFIX}v1`;
const WAIT_MS = 3000;

const FILES = [
  "./",
  "style.css",
  "app.js",
  "manifest.json",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

const HOME = new URL("./", self.location).href;
const URLS = new Set(FILES.map((file) => new URL(file, self.location).href));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Delete only this app's old copies. Other apps can share the same address.
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  const key = url.href === `${HOME}index.html` ? HOME : url.href;

  // Everything else, such as /api/tip, goes to the network as normal.
  if (event.request.method !== "GET" || !URLS.has(key)) return;

  const fromNetwork = fetch(event.request).then(async (response) => {
    if (response.ok && !response.redirected) {
      const copy = response.clone();
      const cache = await caches.open(CACHE);
      await cache.put(key, copy);
    }
    return response;
  });
  event.waitUntil(fromNetwork.catch(() => {}));
  event.respondWith(networkOrCopy(fromNetwork, key));
});

// Use the saved copy if the network fails or is very slow.
async function networkOrCopy(fromNetwork, key) {
  const slow = new Promise((resolve) => setTimeout(resolve, WAIT_MS));
  const response = await Promise.race([fromNetwork, slow]).catch(() => undefined);
  if (response && response.ok) return response;
  const copy = await (await caches.open(CACHE)).match(key);
  return copy || response || fromNetwork;
}
