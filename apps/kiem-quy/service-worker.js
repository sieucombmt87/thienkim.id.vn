// Only manage this app's static resources. Never cache POST requests or login responses.
const CACHE_NAME = 'kim-quy-v9';
const ASSETS = [
  './index.html', './manifest.json', './html2canvas-1.4.1.min.js',
  '../../config/tool-policy.json', '../../config/google-sheet.js?v=tools1', '../../config/modules.js?v=shared3',
  '../../assets/js/tk-auth.js?v=shared3', '../../assets/js/tool-entry.js?v=shared3'
].map(path => new URL(path, self.location.href).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => /^kim-quy-v\d+$/.test(key) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const page = request.mode === 'navigate' &&
    [self.registration.scope, ASSETS[0]].includes(url.origin + url.pathname);
  if (!page && !ASSETS.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const key = page ? ASSETS[0] : request.url;
    try {
      const result = await fetch(request);
      if (result.ok && !result.redirected) await cache.put(key, result.clone()).catch(() => {});
      return result;
    } catch (error) {
      const cached = await cache.match(key);
      if (cached) return cached;
      throw error;
    }
  })());
});
