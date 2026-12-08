/* OJ Service Worker —— 解决 GitHub Pages CDN 极慢导致打不开的问题
 * 策略：
 *   - 静态资源（/oj/assets/*）走 cache-first，装好一次之后秒开
 *   - 页面导航走 network-first，失败时回退缓存
 *   - 后台静默更新缓存
 */
const VERSION = 'oj-v1';
const ASSET_CACHE = VERSION + '-assets';
const PAGE_CACHE = VERSION + '-pages';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(PAGE_CACHE).then((c) => c.add('/oj/').catch(() => {})),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== ASSET_CACHE && k !== PAGE_CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

function isAsset(url) {
  return /\/oj\/assets\//.test(url.pathname);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // 只处理同源
  if (url.origin !== self.location.origin) return;

  // ---- 静态资源：cache-first ----
  if (isAsset(url)) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const hit = await cache.match(req);
        if (hit) {
          // 后台更新，不阻塞
          fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
          }).catch(() => {});
          return hit;
        }
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      })(),
    );
    return;
  }

  // ---- 页面导航：network-first，失败回退缓存 ----
  if (req.mode === 'navigate') {
    e.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res && res.ok) {
            const cache = await caches.open(PAGE_CACHE);
            cache.put(req, res.clone());
          }
          return res;
        } catch {
          const cache = await caches.open(PAGE_CACHE);
          const hit = await cache.match(req) || await cache.match('/oj/');
          if (hit) return hit;
          throw new Error('offline');
        }
      })(),
    );
  }
});
