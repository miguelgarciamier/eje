// Service worker: permite abrir la app sin red. Los datos van por la API y
// nunca se guardan aquí. Funciona en cualquier subcarpeta (p. ej. /eje/).
const CACHE = 'eje-v3';
const ROOT = new URL(self.registration.scope).pathname; // '/eje/'
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([ROOT])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const put = (req, res) => {
  if (res.ok || res.status === 404) {
    const copy = res.clone();
    if (res.ok) caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
};
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;
  // Código y fuentes con hash en el nombre: no cambian nunca → caché primero.
  if (url.pathname.startsWith(ROOT + '_expo/') || url.pathname.startsWith(ROOT + 'assets/')) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => put(e.request, r))));
    return;
  }
  // Páginas: red primero (en GitHub Pages las rutas internas llegan como 404 con la app dentro).
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          if (r.ok) caches.open(CACHE).then((c) => c.put(ROOT, r.clone()));
          return r.status === 404 ? caches.match(ROOT).then((hit) => hit || r) : r;
        })
        .catch(() => caches.match(ROOT)),
    );
    return;
  }
  e.respondWith(fetch(e.request).then((r) => put(e.request, r)).catch(() => caches.match(e.request)));
});
