// #welcome はじめての宿入り。説明ではなく体験から。のれんをくぐり、湯に指を置き、上がってから少しだけ話す。

import { h, toast } from '../ui.js';
import { go } from '../nav.js';
import { update } from '../store.js';
import { bell, unlockAudio } from '../audio.js';
import { bodyFigure, entryRegions } from './body.js';
import { attachHold, pickOutward } from './presence.js';

export function welcomeView(root) {
  const stage = h('div', { class: 'stage welcome hold-scope' });
  root.append(stage);
  let detach = () => {};

  const finish = (to = 'home') => {
    update((st) => (st.onboarded = true));
    go(to);
  };

  function noren() {
    const curtain = h(
      'button',
      { class: 'noren-curtain', id: 'welcome-noren', 'aria-label': 'のれんをくぐる' },
      h('span', { class: 'noren-panel is-left', 'aria-hidden': 'true' }, h('span', { class: 'noren-char' }, 'ゆ')),
      h('span', { class: 'noren-panel is-right', 'aria-hidden': 'true' }, h('span', { class: 'noren-char' }, 'ゆ')),
    );
    stage.replaceChildren(
      h('h1', { class: 'sr-only', tabindex: '-1' }, 'ゆ'),
      h('p', { class: 'welcome-lead' }, 'スマホを、温泉にする。'),
      h('div', { class: 'noren-wrap' }, curtain),
      h('p', { class: 'fine' }, 'のれんに触れて、くぐってください。'),
      h('button', { class: 'link-btn', onclick: () => finish() }, 'とばす'),
    );
    curtain.addEventListener('click', () => {
      unlockAudio();
      bell('soft');
      curtain.classList.add('is-open');
      setTimeout(first, 900);
    });
  }

  function first() {
    const line = h('p', { class: 'hold-line', 'aria-live': 'polite' });
    const fig = bodyFigure('resting');
    fig.light(entryRegions('hands'));
    const btn = h('button', { class: 'figure-btn', id: 'welcome-orb', 'aria-label': '湯に指を置く（長押し）' }, fig.el);
    stage.replaceChildren(
      h('h1', { class: 'welcome-mark', tabindex: '-1' }, 'ゆ'),
      h('p', { class: 'welcome-lead' }, '湯船に指を置いて、そのままに。'),
      h('div', { class: 'home-center hold-keep' }, btn, line),
      h('button', { class: 'link-btn', onclick: () => finish() }, 'とばす'),
    );
    stage.querySelector('h1')?.focus({ preventScroll: true });
    detach = attachHold(btn, {
      figure: fig,
      line,
      onTap: () => toast('指を置いたまま、待ってみてください。'),
      onRelease: (held) => {
        if (held < 3500) {
          toast('もう少しだけ、浸かっていましょう。');
          return;
        }
        detach();
        second();
      },
    });
  }

  function second() {
    stage.replaceChildren(
      h('h1', { class: 'welcome-title', tabindex: '-1' }, 'いい湯でしたか。'),
      h(
        'ol',
        { class: 'welcome-flow' },
        h('li', null, h('strong', null, '浸かる'), h('span', null, '体の内側の、生きている感じを味わう。')),
        h('li', null, h('strong', null, 'すくう'), h('span', null, '湯けむりのように立ちのぼったイメージを、断片のまま。')),
        h('li', null, h('strong', null, '仕立てる'), h('span', null, '湯の花を、湯守（AI）が物語や歌にする。')),
        h('li', null, h('strong', null, '上がる'), h('span', null, '画面を置いて、外の風に。')),
      ),
      h('p', { class: 'welcome-lines' }, h('span', null, '予測や心配ごとは、番頭（AI）に預けて。'), h('span', null, 'ここには、比べるものがありません。')),
      h('p', { class: 'exit-outward' }, pickOutward()),
      h(
        'div',
        { class: 'exit-actions' },
        h('button', { class: 'btn btn-primary', id: 'welcome-start', onclick: () => finish() }, '宿に入る'),
        h('button', { class: 'btn btn-quiet', id: 'welcome-shitaku', onclick: () => finish('shitaku') }, 'このアプリだけのスマホに（支度）'),
      ),
    );
    stage.querySelector('h1')?.focus({ preventScroll: true });
  }

  noren();
  return () => detach();
}
