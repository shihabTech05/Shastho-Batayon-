const CACHE_PREFIX = 'shastho-batayon-';
const CACHE_NAME = `${CACHE_PREFIX}shell-__SB_CACHE_VERSION__`;
const PRECACHE_URLS = ["/*__SB_PRECACHE_ASSETS__*/"].filter(
  (u) => typeof u === 'string' && !u.includes('__SB_PRECACHE_ASSETS__')
);
const IS_PROD_BUILD = PRECACHE_URLS.length > 0;
const DEFAULT_SHELL = ['./', './index.html', './manifest.webmanifest'];
const INITIAL_URLS = IS_PROD_BUILD ? PRECACHE_URLS : DEFAULT_SHELL;

function scopeUrl(rel) {
  return new URL(rel, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        INITIAL_URLS.map(async (url) => {
          const resolved = scopeUrl(url);
          const res = await fetch(resolved, { cache: 'reload' });
          if (!res || !res.ok) {
            throw new Error(`Precache failed for ${resolved} (${res ? res.status : 'no response'})`);
          }
          await cache.put(resolved, res);
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Only cache same-origin public static assets; never cache cross-origin tiles, APIs, or blocked artifacts
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;
  if (url.pathname.includes('/assets/aistudio/')) return;

  // Navigation requests: network-first, falling back to cached app shell
  if (request.mode === 'navigate') {
    const shellIndex = scopeUrl('./index.html');
    const shellRoot = scopeUrl('./');
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(shellIndex, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(shellIndex);
          if (cached) return cached;
          const root = await caches.match(shellRoot);
          return root || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
        })
    );
    return;
  }

  // Production build: cache-first for versioned hashed static assets
  if (IS_PROD_BUILD) {
    const isStaticAsset = /\.(js|css|svg|png|webp|jpg|jpeg|woff2|webmanifest)$/i.test(url.pathname);
    if (!isStaticAsset) return;

    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached || Response.error());
      })
    );
    return;
  }

  // Dev preview mode: network-first with cache fallback so online edits stay fresh and offline reload works
  if (url.pathname.endsWith('/@vite/client')) return;
  const isDevCacheable =
    /\.(js|mjs|css|ts|tsx|svg|png|webp|jpg|jpeg|woff2|webmanifest)$/i.test(url.pathname) ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/.vite/');
  if (!isDevCacheable) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        return cached || Response.error();
      })
  );
});
