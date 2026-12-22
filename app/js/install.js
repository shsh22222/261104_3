// のれん掛けの誘い: 最初の作品ができた直後に一度だけ、「ホーム画面に、のれんを掛けますか」。
// Android/Chrome は本物のインストール。iPhone は手順を一行で。断ったら二度と出さない。

import { h } from './ui.js';
import { flag, setFlag } from './store.js';
import { inAppBrowser } from './lib/links.js';

let deferred = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
  });
  window.addEventListener('appinstalled', () => setFlag('installAsked'));
}

export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
}

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function shouldOfferInstall() {
  return !window.__MA_PREVIEW && !isStandalone() && !flag('installAsked');
}

/** ほかのアプリの中で開いている人へ。ここで残しても、あとで見つからなくなるので。 */
export function inAppNote() {
  const app = inAppBrowser(navigator.userAgent);
  if (!app) return null;
  return h('p', { class: 'inapp-note', role: 'note' }, `いま、${app} の中で開いています。ここにすくった湯の花は、いつものブラウザからは見えません。メニューの「ブラウザで開く」から入りなおすのが、おすすめです。`);
}

/** 誘いの札。出せないときは null。 */
export function installCard() {
  if (inAppBrowser(navigator.userAgent)) return null; // 中の小さなブラウザからは、ホーム画面に置けない
  if (!shouldOfferInstall()) return null;
  const box = h('section', { class: 'install-card', id: 'install-card', 'aria-label': 'ホーム画面に置く' });
  const close = () => {
    setFlag('installAsked');
    box.remove();
  };
  const how = h('p', { class: 'fine', hidden: true }, isIOS() ? '下の共有ボタン（□に↑）→「ホーム画面に追加」。ホーム画面の「ゆ」から開くと、全画面の宿になります。' : 'ブラウザのメニュー（︙）→「アプリをインストール」または「ホーム画面に追加」。');
  box.append(
    h('span', { class: 'install-noren', 'aria-hidden': 'true' }, 'ゆ'),
    h(
      'div',
      { class: 'install-text' },
      h('strong', null, 'のれんを、ホーム画面に掛けますか'),
      h('span', null, '明日、指がいちばん先に届く場所に。'),
      how,
      h(
        'div',
        { class: 'install-actions' },
        h(
          'button',
          {
            class: 'btn btn-small btn-primary',
            id: 'install-yes',
            onclick: async () => {
              if (deferred) {
                const e = deferred;
                deferred = null;
                try {
                  await e.prompt();
                  await e.userChoice;
                } catch {
                  /* noop */
                }
                close();
              } else how.hidden = false;
            },
          },
          '掛ける',
        ),
        h('button', { class: 'btn btn-small btn-quiet', id: 'install-no', onclick: close }, 'いまはいい'),
      ),
    ),
  );
  return box;
}
