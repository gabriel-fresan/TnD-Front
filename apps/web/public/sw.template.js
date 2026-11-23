/* Service worker do T&D: o app abre e funciona sem internet depois da primeira visita.
   Versão e lista de arquivos são preenchidas no build (plugin em vite.config.ts). */
const VERSION = '__VERSION__', CACHE = `td-${VERSION}`, PRECACHE = __PRECACHE__;
const BASE = new URL('./', self.location).pathname;   // /app/ no site, / no desenvolvimento

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => BASE + u))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('td-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  if (req.mode === 'navigate') {   // páginas: rede primeiro (pega a versão nova) e, sem rede, o app já guardado
    e.respondWith(fetch(req).catch(() => caches.match(BASE + 'index.html').then((r) => r || caches.match(BASE))));
    return;
  }
  // arquivos (js, css, ícones, fontes): cache primeiro; o que ainda não estava guardado é guardado ao usar
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })));
});
