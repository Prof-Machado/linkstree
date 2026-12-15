/* ============================================================ */
/* sw.js — Service Worker do PWA                                 */
/* Rede primeiro; se estiver offline, usa a cópia guardada da    */
/* página principal (o site continua abrindo sem internet)       */
/* ============================================================ */

const CACHE = 'machado-v5';
const CORE  = [
  './', 'index.html', 'css/system.css', 'css/styles.css',
  'js/logo.js', 'js/form.js', 'js/entity.js', 'js/transition.js', 'js/portfolio.js',
  'assets/foto-perfil.png', 'assets/bkgg.jpg', 'assets/favicon.svg', 'assets/favicon.png',
  'assets/lattes.png', 'assets/linkedin.png', 'assets/github.png',
  'assets/microsoft.png', 'assets/even3.png', 'assets/email.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        if (res.ok && new URL(e.request.url).origin === location.origin) {
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
