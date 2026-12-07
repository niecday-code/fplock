// FPLock PWA service worker:把網頁外殼存起來,離線也能開啟(藍牙連線本來就不需要網路)。
// 策略:先給快取、同時背景更新(stale-while-revalidate),下次開啟就是新版。改了網頁就把 VERSION 加一,舊快取會被清掉。
const VERSION = 'fplock-v13-2';
const SHELL = ['./', './fplock_remote.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;   // 只處理同網域的 GET
  e.respondWith(
    caches.open(VERSION).then(async cache => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }                 // 有快取:立刻回,背景更新
      const res = await net;
      if (res) return res;
      if (req.mode === 'navigate') return cache.match('./fplock_remote.html');   // 離線開啟任何網址都回到主頁
      return new Response('', { status: 504 });
    })
  );
});
