// #shitaku 宿入りの支度。スマホを「この宿だけを開く」形に整える手引き。
// できたものに印をつけるだけ。点数も、達成率も出さない。

import { h, header, ICONS, copyText, fill } from '../ui.js';
import { go } from '../nav.js';
import { get, update } from '../store.js';
import { appUrl } from './daily.js';

function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
}

const STEPS = [
  {
    id: 'install',
    title: 'のれんを掛ける',
    sub: 'ホーム画面に「ゆ」を置く',
    ios: ['Safari でこのページを開き、共有ボタン（□に↑）を押します。', '「ホーム画面に追加」を選びます。', 'ホーム画面の「ゆ」から開くと、全画面の宿になります。'],
    android: ['Chrome でこのページを開き、右上のメニュー（︙）を押します。', '「アプリをインストール」または「ホーム画面に追加」を選びます。'],
  },
  {
    id: 'center',
    title: '玄関に置く',
    sub: '指がいちばん覚えている場所へ',
    ios: ['「ゆ」を長押しして、ドック（いちばん下の列）の真ん中に置きます。', 'ホーム画面の一枚目は、「ゆ」と外湯（後述）だけにします。'],
    android: ['「ゆ」を長押しして、ドックの真ん中、またはホーム画面の親指の届くところに置きます。'],
  },
  {
    id: 'sotoyu',
    title: '外湯を決める',
    sub: '本当に要るアプリだけを、二枚目に',
    ios: ['電話、連絡、地図、カメラ、支払い、乗換。用のあるアプリ（外湯）を、ホーム画面の二枚目に。', 'SNS・動画・ニュースは、フォルダの奥か、Appライブラリだけに。思い切って消すのも、いい湯です。'],
    android: ['用のあるアプリ（外湯）だけを二枚目に。', 'SNS・動画・ニュースは、ホーム画面から外して、アプリ一覧だけに。'],
  },
  {
    id: 'geta',
    title: '下駄箱をかける',
    sub: 'SNS を開いた瞬間に、一呼吸',
    ios: ['「ショートカット」アプリ →「オートメーション」→「新規」→「App」。', 'つい開いてしまうアプリを選び、「開いている」「すぐに実行」にします。', 'アクション「URLを開く」に、下の下駄箱のURLを入れます。'],
    android: ['MacroDroid などの自動化アプリで、「アプリ起動」をきっかけに下の下駄箱のURLを開くよう設定します。', 'または「Digital Wellbeing」のアプリタイマーで、一日の時間に上限を。'],
    url: true,
  },
  {
    id: 'notice',
    title: '通知を湯止めする',
    sub: '呼ばれない時間をつくる',
    ios: ['設定 →「通知」で、SNS・ニュース・ショッピングの通知を切ります。', '設定 →「集中モード」で「湯」をつくり、電話と大切な人だけを通します。'],
    android: ['設定 →「通知」で、SNS・ニュース・ショッピングの通知を切ります。', '「Digital Wellbeing」の「集中モード」で、気の散るアプリを止めます。'],
  },
  {
    id: 'gray',
    title: '画面を湯けむり色に',
    sub: '色を抜くと、指が離れやすくなる',
    ios: ['設定 →「アクセシビリティ」→「画面表示とテキストサイズ」→「カラーフィルタ」→「グレイスケール」。', '「アクセシビリティショートカット」に入れておくと、横のボタン三回で切り替えられます。'],
    android: ['設定 →「Digital Wellbeing」→「おやすみ時間モード」の「グレースケール」。', '機種によっては「ユーザー補助」→「色補正」からも。'],
  },
  {
    id: 'night',
    title: '夜は、湯を落とす',
    sub: '寝床にスマホを持ちこまない',
    ios: ['寝る前に「寝湯」に浸かったら、スマホは寝室の外で充電します。', '目覚ましは、時計に任せます。'],
    android: ['寝る前に「寝湯」に浸かったら、スマホは寝室の外で充電します。', '目覚ましは、時計に任せます。'],
  },
];

export function shitakuView(root) {
  const ios = isIOS();
  let platform = ios ? 'ios' : 'android';
  const done = () => new Set(get().shitaku || []);

  root.append(
    header('宿入りの支度', 'スマホを開けば、湯がある。そういう一台に、ひとつずつ整えていきます。', h('button', { class: 'icon-btn', 'aria-label': '宿の暮らしへ', onclick: () => go('daily'), svg: ICONS.close })),
  );
  const page = h('div', { class: 'page shitaku' });
  root.append(page);

  function draw() {
    const d = done();
    const gateUrl = appUrl() + '#gate';
    fill(
      page,
      isStandalone() ? h('p', { class: 'fine pad' }, 'いま、ホーム画面の「ゆ」から開いています。のれんは、もう掛かっています。') : null,
      h(
        'div',
        { class: 'chips', role: 'group', 'aria-label': '端末' },
        ['ios', 'android'].map((p) =>
          h(
            'button',
            {
              class: 'chip' + (platform === p ? ' is-on' : ''),
              'aria-pressed': String(platform === p),
              onclick: () => {
                platform = p;
                draw();
              },
            },
            p === 'ios' ? 'iPhone' : 'Android',
          ),
        ),
      ),
      h(
        'ol',
        { class: 'shitaku-list' },
        STEPS.map((s, i) => {
          const on = d.has(s.id);
          const urlEl = h('code', { class: 'url' }, gateUrl);
          return h(
            'li',
            { class: 'shitaku-step' + (on ? ' is-done' : '') },
            h(
              'details',
              { open: !on && [...STEPS].findIndex((x) => !d.has(x.id)) === i },
              h('summary', null, h('span', { class: 'shitaku-no', 'aria-hidden': 'true' }, on ? '済' : String(i + 1)), h('span', { class: 'shitaku-text' }, h('strong', null, s.title), h('span', null, s.sub))),
              h('ol', { class: 'howto-steps' }, s[platform].map((t) => h('li', null, t))),
              s.url
                ? window.__MA_PREVIEW
                  ? h('p', { class: 'fine' }, 'このプレビューでは使えません。ホーム画面に追加した「ゆ」のURL（末尾に #gate）を使ってください。')
                  : h('div', { class: 'url-row' }, urlEl, h('button', { class: 'btn btn-small btn-quiet', onclick: () => copyText(gateUrl, urlEl) }, 'コピー'))
                : null,
              h(
                'button',
                {
                  class: 'btn btn-small' + (on ? ' btn-quiet' : ''),
                  'data-step': s.id,
                  onclick: () => {
                    update((st) => {
                      const set = new Set(st.shitaku || []);
                      if (set.has(s.id)) set.delete(s.id);
                      else set.add(s.id);
                      st.shitaku = [...set];
                    });
                    draw();
                  },
                },
                on ? '印を外す' : 'できた',
              ),
            ),
          );
        }),
      ),
      h(
        'section',
        { class: 'group note-block' },
        h('h2', { class: 'group-title' }, 'これから'),
        h('p', { class: 'body-text' }, 'Android では、ホーム画面そのものを「ゆ」にする宿モード（ランチャー）を、iPhone ではホーム画面に置ける湯船のウィジェットを用意したいと考えています。'),
        h('p', { class: 'fine' }, 'すべてを整えなくても大丈夫です。ひとつ整うごとに、湯は少しずつ澄んでいきます。'),
      ),
    );
  }
  draw();
  return () => {};
}
