/* Rilievo parete — service worker.
   Pagina dell'app: prima la rete (cosi' una versione nuova si vede subito), con la copia
   in cache se la rete manca o non risponde entro 2 secondi.
   Icone, manifest e font: risposta dalla cache e aggiornamento in background. */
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
  if (req.mode === 'navigate' && same) {
    ev.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 2000);
      try {
        const res = await fetch(req.url, { cache: 'no-cache', signal: ctl.signal });
        if (!res.ok) throw new Error('http ' + res.status);
        await cache.put('./index.html', res.clone());
        return res;
      } catch (e) {
        return (await cache.match('./index.html')) || fetch(req);
      } finally { clearTimeout(timer); }
    })());
    return;
  }
  ev.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req);
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    });
    if (hit) { ev.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
