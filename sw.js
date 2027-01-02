// Réseau d'abord pour l'application et ses données (mises à jour automatiques), cache en secours
// hors ligne. Photos et polices : cache d'abord.
const APP_CACHE = 'cp-app';
const MEDIA_CACHE = 'cp-media';
const MEDIA_LIMIT = 80;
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

async function networkFirst(request) {
  const cache = await caches.open(APP_CACHE);
  try {
    const response = await fetch(request.url, { cache: 'no-cache' });
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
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
    event.respondWith(networkFirst(request));
  } else if (request.destination === 'image' || request.destination === 'style' || request.destination === 'font') {
    event.respondWith(cacheFirst(request));
  }
});
