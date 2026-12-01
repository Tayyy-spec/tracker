/* Faz o tracker abrir sem internet: guarda uma cópia dos arquivos no aparelho.
   Com internet, sempre busca a versão mais nova; sem internet, usa a cópia guardada.
   Os dados do tracker (marcações e notas) não passam por aqui: ficam no próprio navegador. */
var CACHE = 'tracker-arquivos-v5';
var FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png',
  'js/model.js', 'js/store.js', 'js/editor.js', 'js/tracker.js', 'js/week.js', 'js/goals.js', 'js/calendar.js', 'js/daycard.js', 'js/notepad.js', 'js/app.js'];

self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('index.html'); });
    })
  );
});
