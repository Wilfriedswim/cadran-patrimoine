// Réseau d'abord pour l'application et ses données (mises à jour automatiques), cache en secours
// hors ligne. Photos et polices : cache d'abord.
const APP_CACHE = 'cp-app';
const MEDIA_CACHE = 'cp-media';
const MEDIA_LIMIT = 80;
const NETWORK_TIMEOUT = 3000;
const APP_FILES = [
  './',
  'index.html',
  'app.js',
  'sync.js',
  'links.js',
  'savoir.js',
  'vendor/tailwind.js',
  'data/brands.json',
  'data/calibres.json',
  'data/glossaire.json',
  'data/pepites.json',
  'data/actus.json',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP_CACHE).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Réseau faible : passé ce délai, la copie locale s'affiche et la nouvelle version arrive en fond.
let slowUntil = 0;

async function networkFirst(event) {
  const { request } = event;
  const cache = await caches.open(APP_CACHE);
  const network = fetch(request.url, { cache: 'no-cache' }).then(async (response) => {
    if (response.ok) await cache.put(request, response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const cached = await cache.match(request, { ignoreSearch: true });
  if (!cached) return network;
  // Un premier délai dépassé suffit : les fichiers suivants n'attendent plus un à un.
  const wait = Date.now() < slowUntil ? 0 : NETWORK_TIMEOUT;
  const timeout = new Promise((resolve) => setTimeout(resolve, wait, cached));
  const first = await Promise.race([network.catch(() => cached), timeout]);
  if (first === cached && wait) slowUntil = Date.now() + 15000;
  return first;
}

async function cacheFirst(request) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MEDIA_LIMIT)).map((key) => cache.delete(key)));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(event));
  } else if (request.destination === 'image' || request.destination === 'style' || request.destination === 'font') {
    event.respondWith(cacheFirst(request));
  }
});
