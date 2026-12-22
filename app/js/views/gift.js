// #gift-<code> おすそわけ湯。誰かから、湯の花が一つ届く。
// 受け取った人の最初の体験が、贈りものから始まる。返事の義務はない（送った人には何も届かない）。

import { h, toast } from '../ui.js';
import { go } from '../nav.js';
import { get, addSeed, addMoment } from '../store.js';
import { bell, unlockAudio } from '../audio.js';
import { playScore } from '../music.js';
import { decodeGift } from '../lib/gift.js';
import { seedTune } from '../lib/compose.js';
import { bathFor } from '../lib/baths.js';
import { markFresh } from '../selection.js';
import { inAppNote } from '../install.js';

export function giftView(root, code) {
  const g = decodeGift(code);
  const stage = h('div', { class: 'stage gift' });
  root.append(stage);
  let stopTune = () => {};
  const newcomer = !get().onboarded;

  if (!g) {
    stage.append(
      h('h1', { class: 'welcome-title', tabindex: '-1' }, 'この湯の花は、湯けむりに消えてしまいました。'),
      h('p', { class: 'muted' }, 'リンクが途中で切れているのかもしれません。'),
      h('div', { class: 'exit-actions' }, h('button', { class: 'btn btn-primary', onclick: () => go('home') }, '宿に入る')),
    );
    return () => {};
  }

  const bath = bathFor(new Date());
  const already = get().seeds.some((s) => s.text === g.text);
  const listen = h(
    'button',
    {
      class: 'btn btn-quiet',
      id: 'gift-listen',
      onclick: () => {
        unlockAudio();
        stopTune();
        stopTune = playScore(seedTune(g));
      },
    },
    'この一行の旋律を聴く',
  );

  function accept(next) {
    stopTune();
    if (!get().seeds.some((s) => s.text === g.text)) {
      const seed = addSeed({ ...g, tex: [], from: 'gift', bath: bath.name });
      markFresh(seed.id);
      addMoment('practice', { label: 'おすそわけを受け取った' });
    } else toast('もう、池に浮かんでいます。');
    bell('soft');
    go(next);
  }

  stage.append(
    h('div', { class: 'yuge-steam', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')),
    h('p', { class: 'eyebrow' }, 'おすそわけ湯'),
    h('h1', { class: 'welcome-title', tabindex: '-1' }, '湯の花が、ひとつ届きました。'),
    h('div', { class: 'gift-flower', style: { '--c': g.color } }, h('span', { class: 'sheet-flower', 'aria-hidden': 'true' }), h('p', { class: 'gift-text' }, g.text), g.colorName ? h('p', { class: 'sheet-meta' }, g.colorName) : null),
    h('p', { class: 'muted' }, '誰かが湯に浸かっていたとき、湧いてきた一行です。少し、眺めてみてください。'),
    listen,
    inAppNote() || '',
    h(
      'div',
      { class: 'exit-actions' },
      newcomer
        ? h('button', { class: 'btn btn-primary', id: 'gift-accept', onclick: () => accept('welcome') }, '受け取って、のれんをくぐる')
        : h('button', { class: 'btn btn-primary', id: 'gift-accept', onclick: () => accept('spring') }, already ? '池を見にいく' : '自分の池に浮かべる'),
      newcomer ? null : h('button', { class: 'btn btn-quiet', id: 'gift-reply', onclick: () => accept('yuge') }, 'この一行から、湯けむりを'),
    ),
    h('p', { class: 'fine' }, newcomer ? '「ゆ」は、スマホを温泉にするアプリです。比べるものも、通知もありません。' : '送った人には、受け取ったかどうかも届きません。'),
  );
  return () => stopTune();
}
