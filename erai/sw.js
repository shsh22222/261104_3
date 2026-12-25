// 電波がなくても祭りはできる。ファイルを変えたら VERSION を上げる（tests/unit/erai.test.mjs が一覧の漏れを見つける）。
// 同じ場所に別のアプリが置かれていても、よその棚には手を出さない。
const PREFIX = 'eraikoccha-';
const VERSION = `${PREFIX}v1`;
const FONTS = `${PREFIX}fonts`;
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './js/ai.js',
  './js/altitude.js',
  './js/draw.js',
  './js/main.js',
  './js/news.js',
  './js/paper.js',
  './js/rand.js',
  './js/safety.js',
  './js/scenes.js',
  './js/sound.js',
  './js/store.js',
  './js/tategaki.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== VERSION && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONTS).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(
    caches
      .open(VERSION)
      .then((c) => c.match(key))
      .then((hit) => hit || fetch(req)),
  );
});
