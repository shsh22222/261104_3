// #yuge 湯けむり。立ちのぼってきたイメージを、断片のまま、声と言葉と色と手ざわりですくう。

import { h, closeButton, toast, chip } from '../ui.js';
import { back, go } from '../nav.js';
import { addSeed, addMoment } from '../store.js';
import { bell, haptic } from '../audio.js';
import { micButton } from '../voice.js';
import { playScore } from '../music.js';
import { COLORS, TEXTURES } from '../content.js';
import { seasonFor } from '../lib/seasons.js';
import { partOfDay, seasonWord } from '../lib/day.js';
import { bathFor } from '../lib/baths.js';
import { seedTune } from '../lib/compose.js';
import { markFresh } from '../selection.js';

// 湯の花の便りから「続きを湧かせる」とき、前の一行を添えておく
let fromText = null;
export function yugeFrom(text) {
  fromText = text;
}

export function yugeView(root) {
  const from = fromText;
  fromText = null;
  const now = new Date();
  const bath = bathFor(now);
  let color = COLORS[1];
  const tex = new Set();
  let stopTune = () => {};

  const ta = h('textarea', {
    id: 'yuge-text',
    class: 'yuge-text',
    rows: '3',
    maxlength: '400',
    placeholder: '例: 信号待ちの犬が、雲を数えていた',
    'aria-label': '立ちのぼってきたもの',
  });
  const partial = h('p', { class: 'mic-partial', 'aria-live': 'polite' });
  const mic = micButton({
    onPartial: (t) => (partial.textContent = t),
    onFinal: (t) => {
      partial.textContent = '';
      ta.value = (ta.value.trim() ? ta.value.trim() + ' ' : '') + t.trim();
    },
  });

  const colorName = h('span', { class: 'color-name' }, color.name);
  const swatches = COLORS.map((c) =>
    h('button', {
      class: 'swatch' + (c === color ? ' is-on' : ''),
      type: 'button',
      style: { '--c': c.hex },
      'aria-label': c.name,
      'aria-pressed': String(c === color),
      onclick: (e) => {
        color = c;
        colorName.textContent = c.name;
        swatches.forEach((s) => {
          const on = s === e.currentTarget;
          s.classList.toggle('is-on', on);
          s.setAttribute('aria-pressed', String(on));
        });
        document.querySelector('.yuge')?.style.setProperty('--seed-color', c.hex);
      },
    }),
  );

  const texChips = TEXTURES.map((t) =>
    chip(t, {
      onclick: (e) => {
        const el = e.currentTarget;
        if (tex.has(t)) tex.delete(t);
        else if (tex.size >= 2) {
          toast('手ざわりは、二つまで。');
          return;
        } else tex.add(t);
        const on = tex.has(t);
        el.classList.toggle('is-on', on);
        el.setAttribute('aria-pressed', String(on));
      },
    }),
  );

  function current() {
    return { text: ta.value.trim(), color: color.hex, colorName: color.name, tex: [...tex] };
  }

  function listen() {
    const c = current();
    if (!c.text) {
      toast('まず、ひとことすくってみてください。');
      return;
    }
    stopTune();
    stopTune = playScore(seedTune(c));
  }

  function scoop() {
    const c = current();
    if (!c.text) {
      toast('浮かんだものを、ひとことだけでも。');
      ta.focus();
      return;
    }
    mic._stop?.();
    stopTune();
    const season = seasonFor(now);
    const seed = addSeed({ ...c, ko: season.ko, season: seasonWord(now), part: partOfDay(now), bath: bath.name });
    addMoment('practice', { label: '湯けむりをすくった' });
    markFresh(seed.id);
    bell('soft');
    haptic([8, 30, 8]);
    const wrap = document.querySelector('.yuge');
    wrap?.classList.add('scooped');
    setTimeout(() => go('spring'), 1100);
  }

  root.append(
    h('div', { class: 'immersive-top' }, closeButton(back)),
    h(
      'div',
      { class: 'stage yuge', style: { '--seed-color': color.hex } },
      h('div', { class: 'yuge-steam', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')),
      h('p', { class: 'eyebrow' }, '湯けむり'),
      h('h1', { class: 'yuge-title', tabindex: '-1' }, '立ちのぼってきたものを、断片のまま。'),
      from ? h('p', { class: 'yuge-odai yuge-from' }, `前の湯の花: 「${from}」── その続きを、ひとこと。`) : h('p', { class: 'yuge-odai' }, `今日のお題（使わなくても）: ${bath.odai}`),
      h('div', { class: 'yuge-field' }, ta, h('span', { class: 'yuge-flower', 'aria-hidden': 'true' })),
      h('div', { class: 'mic-row' }, mic, partial),
      h('div', { class: 'yuge-row' }, h('p', { class: 'eyebrow' }, '色 ', colorName), h('div', { class: 'swatches' }, swatches)),
      h('div', { class: 'yuge-row' }, h('p', { class: 'eyebrow' }, '手ざわり'), h('div', { class: 'chips' }, texChips)),
      h('div', { class: 'exit-actions' }, h('button', { class: 'btn btn-primary', id: 'yuge-save', onclick: scoop }, 'すくう'), h('button', { class: 'btn btn-quiet', id: 'yuge-listen', onclick: listen }, '鳴らしてみる')),
      h('p', { class: 'fine' }, '評価はいりません。意味が通らなくてもいい。湯の花になって、池に浮かびます。'),
    ),
  );
  return () => {
    stopTune();
    mic._stop?.();
  };
}
