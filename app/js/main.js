// ゆ — スマホを、温泉にする。
// 画面の振り分け、のれん（しばらくぶりに開いたとき）、湯冷め（一覧に長くいるとき）。

import { get, settings, touchSeen, whenUnsaved } from './store.js';
import { unlockAudio, stopSpeech, bell } from './audio.js';
import { applyTheme } from './theme.js';
import { TABS, currentRoute, rememberTab, setRenderHook } from './nav.js';
import { h, warmFiles, toast } from './ui.js';
import { warmAI } from './ai.js';
import { warmVoice } from './voice.js';
import { bathFor } from './lib/baths.js';
import { homeView } from './views/home.js';
import { breathView } from './views/breath.js';
import { practiceView, learnView } from './views/practice.js';
import { playerView } from './views/player.js';
import { dailyView, anchorsView } from './views/daily.js';
import { gateView } from './views/gate.js';
import { bellsView, bellView, bellSessionView } from './views/bells.js';
import { sosView } from './views/sos.js';
import { cloudsView } from './views/clouds.js';
import { entryView } from './views/body.js';
import { breatheWithView } from './views/breathewith.js';
import { haikuView } from './views/haiku.js';
import { samuView } from './views/samu.js';
import { eveningView } from './views/evening.js';
import { skyView } from './views/sky.js';
import { prefsView } from './views/prefs.js';
import { welcomeView } from './views/welcome.js';
import { datsuiView } from './views/datsui.js';
import { totonoiView } from './views/totonoi.js';
import { yugeView } from './views/yuge.js';
import { springView } from './views/spring.js';
import { yumoriView } from './views/yumori.js';
import { loungeView } from './views/lounge.js';
import { workView } from './views/work.js';
import { shitakuView } from './views/shitaku.js';
import { giftView } from './views/gift.js';

// immersive: タブバーを隠し、画面いっぱいに使う。browse: 湯冷めを数える一覧の画面
const ROUTES = {
  home: { view: homeView, browse: true },
  spring: { view: springView, browse: true },
  lounge: { view: loungeView, browse: true },
  practice: { view: practiceView, tab: 'home', browse: true },
  daily: { view: dailyView, tab: 'home', browse: true },
  sky: { view: skyView, tab: 'home', browse: true },
  learn: { view: learnView, tab: 'home', browse: true },
  prefs: { view: prefsView, tab: 'home', browse: true },
  anchors: { view: anchorsView, tab: 'home', browse: true },
  bells: { view: bellsView, tab: 'home', browse: true },
  shitaku: { view: shitakuView, tab: 'home' },
  haiku: { view: haikuView, tab: 'home' },
  samu: { view: samuView, tab: 'home' },
  clouds: { view: cloudsView, tab: 'home' },
  datsui: { view: datsuiView, tab: 'home' },
  'body-entry': { view: entryView, tab: 'home' },
  yumori: { view: yumoriView, tab: 'spring' },
  breath: { view: breathView, immersive: true },
  gate: { view: gateView, immersive: true },
  geta: { view: gateView, immersive: true },
  bell: { view: bellView, immersive: true },
  'bell-session': { view: bellSessionView, immersive: true },
  sos: { view: sosView, immersive: true },
  'breathe-with': { view: breatheWithView, immersive: true },
  evening: { view: eveningView, immersive: true },
  welcome: { view: welcomeView, immersive: true },
  totonoi: { view: totonoiView, immersive: true },
  yuge: { view: yugeView, immersive: true },
  inquiry: { view: (root) => playerView(root, 'inquiry'), immersive: true },
};

const view = document.getElementById('view');
let cleanup = null;
let route = null;

function resolve(name) {
  if (ROUTES[name]) return ROUTES[name];
  let m = /^play-([a-z0-9-]+)$/.exec(name);
  if (m) return { view: (root) => playerView(root, m[1]), immersive: true };
  m = /^work-([a-z0-9]+)$/.exec(name);
  if (m) return { view: (root) => workView(root, m[1]), tab: 'lounge' };
  m = /^gift-([A-Za-z0-9_-]+)$/.exec(name);
  if (m) return { view: (root) => giftView(root, m[1]), immersive: true };
  return null;
}

function render() {
  let name = currentRoute();
  // はじめての人には案内を。ただし #gate や #bell など、外から直接開かれた画面はそのまま。
  if (!get().onboarded && name === 'home') name = 'welcome';
  route = resolve(name);
  if (!route) {
    name = 'home';
    route = ROUTES.home;
  }

  try {
    cleanup?.();
  } catch {
    /* noop */
  }
  cleanup = null;
  stopSpeech();
  document.body.classList.remove('is-void', 'holding');
  view.replaceChildren();
  document.body.classList.toggle('immersive', !!route.immersive);
  document.body.dataset.route = name;

  rememberTab(name);
  const activeTab = TABS.includes(name) ? name : route.tab;
  document.querySelectorAll('.tabbar a').forEach((a) => {
    const on = a.dataset.tab === activeTab;
    a.classList.toggle('is-on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  const result = route.view(view);
  cleanup = typeof result === 'function' ? result : null;
  window.scrollTo(0, 0);
  const heading = view.querySelector('h1');
  if (heading) heading.focus({ preventScroll: true });
}

// ---- のれん ----
// しばらくぶり（30分以上）に開いたとき、のれんをくぐってから入る。外の世界と、湯の世界の境目。

const AWAY = 30 * 60000;
let norenEl = null;

function showNoren() {
  if (norenEl || !settings().noren || !get().onboarded) return;
  if (route?.immersive) return; // 下駄箱や鐘から来たときは、そのまま
  const open = () => {
    if (!norenEl || norenEl.classList.contains('is-open')) return;
    unlockAudio();
    bell('soft');
    norenEl.classList.add('is-open');
    const el = norenEl;
    setTimeout(() => {
      el.remove();
      if (norenEl === el) norenEl = null;
      view.querySelector('h1')?.focus({ preventScroll: true });
    }, 900);
  };
  norenEl = h(
    'div',
    { class: 'noren-overlay', role: 'dialog', 'aria-label': 'のれん' },
    h(
      'button',
      { class: 'noren-curtain', id: 'noren', 'aria-label': 'のれんをくぐる', onclick: open },
      h('span', { class: 'noren-panel is-left', 'aria-hidden': 'true' }, h('span', { class: 'noren-char' }, 'ゆ')),
      h('span', { class: 'noren-panel is-right', 'aria-hidden': 'true' }, h('span', { class: 'noren-char' }, 'ゆ')),
    ),
    h('p', { class: 'noren-hint' }, `${bathFor(new Date()).name}、沸いています。`),
  );
  norenEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') open();
  });
  document.body.append(norenEl);
  norenEl.querySelector('button')?.focus({ preventScroll: true });
}

function maybeNoren() {
  const last = get().lastSeen;
  if (last && Date.now() - last > AWAY) showNoren();
}

// ---- 湯冷め ----
// 一覧の画面（browse）に、指を置かずに長くいると、そっと上がりどきを知らせる。唯一の入口であって、長居の場所ではない。

const TICK = 5000;
let warm = 0;
let coolEl = null;

function hideCooling() {
  coolEl?.remove();
  coolEl = null;
}

function showCooling() {
  if (coolEl) return;
  coolEl = h(
    'div',
    { class: 'cooling', role: 'status' },
    h('p', { class: 'cooling-text' }, '湯冷めしないうちに。そろそろ、上がりどきです。'),
    h(
      'div',
      { class: 'cooling-actions' },
      h(
        'button',
        {
          class: 'btn btn-small btn-primary',
          id: 'cool-rest',
          onclick: () => {
            hideCooling();
            const rest = h(
              'div',
              { class: 'rest-veil', role: 'dialog', 'aria-label': '湯上がり', tabindex: '-1' },
              h('p', { class: 'rest-title' }, '湯上がりです。'),
              h('p', { class: 'rest-sub' }, 'スマホを置いて、外の風に。'),
              h('p', { class: 'fine' }, '触れると、宿に戻ります。'),
            );
            rest.addEventListener('click', () => rest.remove());
            document.body.append(rest);
            rest.focus({ preventScroll: true });
            bell('soft');
          },
        },
        '上がる',
      ),
      h(
        'button',
        {
          class: 'btn btn-small btn-quiet',
          id: 'cool-stay',
          onclick: () => {
            hideCooling();
            warm = 0;
          },
        },
        'もう少し',
      ),
    ),
  );
  document.body.append(coolEl);
}

setInterval(() => {
  const min = settings().coolMin;
  if (document.visibilityState !== 'visible') return;
  if (!min || !route?.browse || document.body.classList.contains('holding') || norenEl) return;
  warm += TICK;
  if (warm >= min * 60000) {
    warm = 0;
    showCooling();
  }
}, TICK);

// 宿を離れたら（画面を閉じたら）、湯冷めの数えはじめに戻し、出た時刻を宿帳に。
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    warm = 0;
    hideCooling();
    touchSeen();
  } else {
    maybeNoren();
  }
});
window.addEventListener('pagehide', () => touchSeen());

setRenderHook(render);
window.addEventListener('hashchange', render);
// iOS は、利用者の最初の操作の中で音を解放する必要がある
window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });

document.documentElement.style.setProperty('--yu-water', bathFor(new Date()).water);
applyTheme();
whenUnsaved(() => toast('宿帳に書き込めません。端末の空きがないか、プライベートブラウズかもしれません。帳場から書き出しておけます。'));
warmAI();
warmVoice();
warmFiles();
render();
maybeNoren();
touchSeen();

// 書体は、画面が出てから。回線が遅くても、先に湯船が見えるように（それまでは端末の明朝とゴシック）
if (!window.__MA_PREVIEW) {
  document.head.append(h('link', { rel: 'stylesheet', href: document.querySelector('meta[name="yu-fonts"]').content }));
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

