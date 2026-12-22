// オフラインでも開けるように、アプリ本体をキャッシュする。
// ファイルを追加・変更したら VERSION を上げる（tests/unit/sw.test.mjs が一覧の漏れを検出する）。
// vendor/（公式 SDK）は、API キーを置いた人だけが使うので、最初に読んだときにキャッシュする。
const VERSION = 'yu-v4';
const FONT_CACHE = 'ma-fonts';

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './icons/maskable-512.png',
  './js/main.js',
  './js/ai.js',
  './js/audio.js',
  './js/content.js',
  './js/music.js',
  './js/nav.js',
  './js/selection.js',
  './js/store.js',
  './js/theme.js',
  './js/ui.js',
  './js/voice.js',
  './js/lib/baths.js',
  './js/lib/compose.js',
  './js/lib/day.js',
  './js/lib/ics.js',
  './js/lib/links.js',
  './js/lib/midi.js',
  './js/lib/perception.js',
  './js/lib/pool.js',
  './js/lib/prompts.js',
  './js/lib/rhythm.js',
  './js/lib/seasons.js',
  './js/lib/sky.js',
  './js/lib/works.js',
  './js/views/bells.js',
  './js/views/body.js',
  './js/views/breath.js',
  './js/views/breathewith.js',
  './js/views/clouds.js',
  './js/views/daily.js',
  './js/views/datsui.js',
  './js/views/evening.js',
  './js/views/gate.js',
  './js/views/haiku.js',
  './js/views/home.js',
  './js/views/lounge.js',
  './js/views/player.js',
  './js/views/practice.js',
  './js/views/prefs.js',
  './js/views/presence.js',
  './js/views/samu.js',
  './js/views/shitaku.js',
  './js/views/sky.js',
  './js/views/sos.js',
  './js/views/spring.js',
  './js/views/totonoi.js',
  './js/views/welcome.js',
  './js/views/work.js',
  './js/views/yuge.js',
  './js/views/yumori.js',
  './js/card.js',
  './js/install.js',
  './js/lib/gift.js',
  './js/lib/today.js',
  './js/views/gift.js',
  './js/views/yutime.js',
  './js/craft.js',
  './js/scene.js',
  './js/lib/backup.js',
  './js/lib/scenery.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' … ブラウザが手元に持っている古いファイルを、新しい版の棚に入れてしまわないように
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== FONT_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts: 一度読んだら手元に置く
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        const net = fetch(req)
          .then((res) => {
            if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      }),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // 画面遷移は、手元の index.html をすぐ返す（電波が弱くても待たせない。中身の js と版もそろう）。
  // 新しい版は、裏でこの sw.js が入れかわったときに、まるごと届く。
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then((hit) => hit || fetch(req)));
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
