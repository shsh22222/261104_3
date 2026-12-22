// #gate（#geta）下駄箱。ほかのアプリ（外湯）へ出かける前に、下駄を履きかえる一呼吸。
// iPhone のショートカットなどで、SNS を開いた瞬間にここへ来るように置いておく。

import { h, closeButton, exitRitual } from '../ui.js';
import { orb, runBreath } from './breath.js';
import { addMoment } from '../store.js';
import { back, go } from '../nav.js';
import { bell } from '../audio.js';
import { thenUrl } from '../lib/links.js';

export function gateView(root) {
  const stage = h('div', { class: 'stage geta' });
  root.append(h('div', { class: 'immersive-top' }, closeButton(back)), stage);
  let stop = () => {};
  let exitEl = null;

  const o = orb('orb-breath');
  const label = h('p', { class: 'breath-label', 'aria-live': 'polite' });
  stage.append(
    h('div', { class: 'geta-box', 'aria-hidden': 'true' }, h('span'), h('span'), h('span', { class: 'is-mine' }), h('span')),
    h('h1', { class: 'gate-eyebrow', tabindex: '-1' }, '下駄箱'),
    h('div', { class: 'orb-wrap' }, o),
    label,
    h('p', { class: 'breath-hint' }, '出かける前に、一呼吸だけ。'),
  );
  stop = runBreath(o, label, { onDone: ask });

  function ask() {
    stage.replaceChildren(
      h('h1', { class: 'gate-q', tabindex: '-1' }, 'どこへ、出かけますか。'),
      h(
        'div',
        { class: 'gate-choices' },
        h('button', { class: 'choice', onclick: () => answer('need') }, h('strong', null, '用がある'), h('span', null, '連絡、調べもの、支払い。外湯へ')),
        h('button', { class: 'choice', onclick: () => answer('habit') }, h('strong', null, 'なんとなく'), h('span', null, '気づいたら、手に取っていた')),
        h('button', { class: 'choice', onclick: () => answer('escape') }, h('strong', null, '何かから離れたい'), h('span', null, '退屈、不安、疲れ')),
      ),
    );
  }

  function answer(kind) {
    const t = thenUrl(location.search);
    if (kind === 'need') {
      addMoment('gate', { label: '用があって出かけた' });
      stage.replaceChildren(
        h('h1', { class: 'gate-q', tabindex: '-1' }, 'いってらっしゃい。'),
        h('p', { class: 'gate-note' }, '用が済んだら、下駄を脱いで、湯に戻りましょう。'),
        h('div', { class: 'exit-actions' }, t ? h('a', { class: 'btn btn-primary', href: t }, '出かける') : null, h('button', { class: 'btn btn-quiet', onclick: back }, '閉じる')),
      );
      return;
    }
    const note =
      kind === 'habit'
        ? '気づけました。その「なんとなく」の下に、どんな感覚がありますか。'
        : '離れたい気持ちに、気づけました。それなら、外より、湯のほうへ。';
    stage.replaceChildren(
      h('h1', { class: 'gate-q', tabindex: '-1' }, note),
      h(
        'div',
        { class: 'gate-choices' },
        h(
          'button',
          {
            class: 'choice',
            id: 'geta-bath',
            onclick: () => {
              addMoment('gate', { label: '湯に戻った' });
              go('home');
            },
          },
          h('strong', null, '湯に戻る'),
          h('span', null, '湯船に指を置いて、一分だけ'),
        ),
        h(
          'button',
          {
            class: 'choice',
            onclick: () => {
              addMoment('gate', { label: 'スマホを置いた' });
              bell('soft');
              exitEl = exitRitual({ title: '下駄を脱いで、スマホを置きましょう。', lines: ['顔を上げると、', 'ここがあります。'], actions: [h('button', { class: 'btn btn-quiet', onclick: back }, '閉じる')] });
              stage.replaceChildren(exitEl);
            },
          },
          h('strong', null, 'スマホを置く'),
          h('span', null, 'いちばん、いい湯かもしれません'),
        ),
        kind === 'escape' ? h('button', { class: 'choice', onclick: () => go('sos') }, h('strong', null, '水風呂（のぼせたとき）'), h('span', null, '揺れている気持ちと、二分だけ')) : null,
      ),
      t
        ? h('a', { class: 'link-btn', href: t, onclick: () => addMoment('gate', { label: '気づいて出かけた' }) }, 'それでも出かける')
        : h(
            'button',
            {
              class: 'link-btn',
              onclick: () => {
                addMoment('gate', { label: '気づいて出かけた' });
                back();
              },
            },
            'それでも出かける',
          ),
    );
  }

  return () => {
    stop();
    exitEl?._cleanup?.();
  };
}
