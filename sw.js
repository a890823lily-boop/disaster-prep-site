/* 防災資訊網 Service Worker：預先快取所有檔案，讓 APP 離線也能開啟 */
var CACHE_NAME = 'disaster-prep-v16';
var PRECACHE = [
  './',
  'index.html',
  'rocks.html',
  'rock-game.html',
  'landforms.html',
  'landforms-lab.html',
  'rock-strata.html',
  'css/style.css',
  'css/rocks.css',
  'css/rock-game.css',
  'css/landforms.css',
  'css/landforms-lab.css',
  'css/rock-strata.css',
  'js/main.js',
  'js/quiz.js',
  'js/rock-art.js',
  'js/lesson-kit.js',
  'js/rocks.js',
  'js/rock-game.js',
  'js/landforms.js',
  'js/landforms-lab.js',
  'js/campus-rocks.js',
  'js/rock-strata.js',
  'js/vendor/three.module.min.js',
  'js/vendor/OrbitControls.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(PRECACHE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

/* 先用網路取得最新版本並更新快取；斷網時改用快取 */
self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(function (response) {
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      })
      .catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          if (request.mode === 'navigate') return caches.match('index.html');
          return Response.error();
        });
      })
  );
});
