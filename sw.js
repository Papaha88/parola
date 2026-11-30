/* PAROLA — офлайн-помощник. Работает, только когда приложение открыто с сайта:
   при первом визите сохраняет все файлы приложения в телефоне, и дальше оно
   открывается без интернета. При обновлении приложения увеличьте номер версии. */
var VERSION = 'parola-1';
var FILES = [
  './', 'index.html', 'css/app.css', 'icon.svg', 'manifest.webmanifest',
  'js/data.js', 'js/store.js', 'js/ui.js', 'js/reader.js',
  'js/views-main.js', 'js/views-dict.js', 'js/views-more.js', 'js/app.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Сначала берём файл из сохранённых, и только если его нет — из сети.
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (hit) {
    return hit || fetch(e.request).then(function (res) {
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    });
  }));
});
