/* Rilievo parete — service worker.
   Strategia: risposta immediata dalla cache (anche offline) e aggiornamento in background.
   Una nuova versione pubblicata arriva quindi alla seconda apertura dell'app. */
const CACHE = 'rilievo-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !FONT_HOSTS.includes(url.hostname)) return;
  ev.respondWith(caches.open(CACHE).then(async cache => {
    // le navigazioni rispondono sempre con la pagina dell'app
    const key = req.mode === 'navigate' ? './index.html' : req;
    const hit = await cache.match(key);
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    });
    if (hit) { ev.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
