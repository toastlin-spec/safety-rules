/* 安全衛生工作守則 — Service Worker（離線快取）
 * 更新內容後請變更 VERSION（可執行 tools/bump-version.py 自動計算），
 * 員工手機連網開啟時就會下載新版並提示「立即套用」。 */
var VERSION = "b2d207fa40";
var CACHE = 'safety-rules-' + VERSION;
var ASSETS = [
  './',
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/config.js",
  "js/app.js",
  "js/boot.js",
  "data/content.enc.js",
  "icons/apple-touch-icon.png",
  "icons/favicon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "icons/shortcut-search.png",
  "icons/shortcut-sos.png"
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('safety-rules-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

/* 先用快取（離線可用），沒有才連網 */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html').then(function (r) { return r || fetch(req); }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (r) {
    return r || fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  }));
});
