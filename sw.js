// Verwijder nooit bestanden waar een oudere versie nog naar verwijst (zoals icons/icon-180.png): Safari kan de oude
// pagina nog in de cache hebben en vindt dan het icoon niet meer.
// Maakt de app offline bruikbaar. Verhoog VERSION bij elke wijziging, dan krijgt de telefoon de nieuwe versie.
const VERSION = '5';
const NAME = `overload-${VERSION}`;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/store.js', 'js/logic.js', 'js/charts.js', 'js/device.js', 'data/exercises.js', 'data/seed.js', 'fonts/archivo.woff2', 'icons/overload-180.png', 'icons/overload-192.png', 'icons/overload-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
// Andere apps op hetzelfde adres hebben hun eigen cache, dus alleen eigen oude versies opruimen
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('overload-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'nu') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && new URL(e.request.url).pathname === new URL(self.registration.scope).pathname && (await c.match('index.html'))) || fetch(e.request)));
});
