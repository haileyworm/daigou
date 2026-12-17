/* 蟲蟲對對碰許願清單 Service Worker（讓網站可以「加到主畫面」當 App 用）
   - 網站自己的檔案：先上網拿最新版，沒網路才用上次存的版本（所以你更新網站，大家打開就是新的）
   - Firebase 程式庫、Google 字型：網址有版本號，存一次就一直用
   - Firestore 資料、登入：不經過這裡，照原本的方式連線
   有改 sw.js 本身時，把下面的版本號 +1 即可。 */
const VERSION = 'daigou-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const LIB_HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 同網站的檔案：網路優先，失敗才用快取
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
    return;
  }

  // Firebase 程式庫、字型：快取優先（網址有版本號，不會變）
  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
  // 其他（Firestore、Google 登入）不處理，照原本方式連線
});
