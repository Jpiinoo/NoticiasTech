/* Service worker: app shell offline + news.json "network-first" + caché de imágenes limitada. */
const VERSION = 'v2';
const SHELL_CACHE = `shell-${VERSION}`;
const DATA_CACHE = 'data';
const IMG_CACHE = 'img';
const IMG_MAX = 80;
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, DATA_CACHE, IMG_CACHE]);
    for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/news.json')) {
      event.respondWith(networkFirst(req));
    } else if (req.mode === 'navigate') {
      event.respondWith(staleWhileRevalidate(req, 'index.html'));
    } else {
      event.respondWith(staleWhileRevalidate(req));
    }
    return;
  }

  if (req.destination === 'image') event.respondWith(cacheFirstImage(req));
});

async function networkFirst(req) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const res = await fetch(req, { signal: AbortSignal.timeout(8000) });
    if (res.ok) await cache.put(req.url.split('?')[0], res.clone());
    return res;
  } catch {
    const cached = await cache.match(req.url.split('?')[0]);
    if (!cached) return new Response('{"items":[]}', { status: 503, headers: { 'Content-Type': 'application/json' } });
    // Marca la respuesta para que la app muestre "Sin conexión"
    const headers = new Headers(cached.headers);
    headers.set('X-From-Cache', '1');
    return new Response(await cached.blob(), { status: 200, headers });
  }
}

async function staleWhileRevalidate(req, fallback) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(req, { ignoreSearch: true }) || (fallback && await cache.match(fallback));
  const network = fetch(req)
    .then((res) => {
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);
  return cached || (await network) || new Response('Sin conexión', { status: 503 });
}

async function cacheFirstImage(req) {
  const cache = await caches.open(IMG_CACHE);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === 'opaque') {
      await cache.put(req, res.clone());
      const keys = await cache.keys();
      for (const k of keys.slice(0, Math.max(0, keys.length - IMG_MAX))) await cache.delete(k);
    }
    return res;
  } catch {
    return Response.error();
  }
}
