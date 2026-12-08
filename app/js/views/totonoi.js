// #totonoi 蒸し風呂。温（締める）・冷（ゆるめて長く吐く）・外気浴（広がるものを味わう）を二巡。
// 快は、追うものではなく、来たものを味わうもの。

import { h, closeButton, exitRitual } from '../ui.js';
import { bell, haptic, keepAwake, unlockAudio } from '../audio.js';
import { addMoment } from '../store.js';
import { back, go } from '../nav.js';
import { totonoiSequence } from '../content.js';
import { bodyFigure } from './body.js';
import { breathLoop } from './breath.js';

const TEMP_LABEL = { hot: '温', cold: '冷', air: '外気浴' };

export function totonoiView(root) {
  const stage = h('div', { class: 'stage totonoi' });
  root.append(h('div', { class: 'immersive-top' }, closeButton(() => close())), stage);
  let timers = [];
  let release = () => {};
  let stopBreath = () => {};
  let exitEl = null;
  let startedAt = 0;
  let alive = true;

  stage.append(
    h(
      'div',
      { class: 'pre' },
      h('p', { class: 'eyebrow' }, '蒸し風呂 ・ 約3分'),
      h('h1', { class: 'pre-title', tabindex: '-1' }, 'ととのい'),
      h('p', { class: 'pre-intro' }, '体を締めて温め、ゆるめて冷まし、外気浴で味わう。サウナの切り替えを、スマホの上で。'),
      h('button', { class: 'btn btn-primary btn-wide', id: 'tt-start', onclick: start }, 'はじめる'),
      h('p', { class: 'fine' }, '力は七分目で。痛いところがあれば、そこは締めずに。いつでもやめられます。'),
    ),
  );

  function start() {
    unlockAudio();
    startedAt = Date.now();
    const fig = bodyFigure('figure-player');
    const badge = h('p', { class: 'tt-badge', 'aria-live': 'polite' });
    const text = h('p', { class: 'step-text' });
    stage.classList.add('player');
    stage.replaceChildren(h('div', { class: 'step-wrap has-figure' }, badge, fig.el, text));
    keepAwake().then((r) => {
      if (alive) release = r;
      else r();
    });
    bell('bowl');
    const seq = totonoiSequence(2);
    timers = seq.map(([at, temp, line, regions]) =>
      setTimeout(() => {
        if (temp === 'end') return finish();
        fig.light(regions);
        fig.temp(temp === 'hot' || temp === 'cold' || temp === 'air' ? temp : null);
        if (temp && badge.textContent !== TEMP_LABEL[temp]) {
          badge.textContent = TEMP_LABEL[temp];
          if (temp === 'hot') haptic([30, 40, 30]);
          if (temp === 'cold') haptic(60);
          if (temp === 'air') {
            bell('soft');
            stopBreath();
            stopBreath = breathLoop({ delay: 300, onInhale: (s) => fig.phase('in', s), onExhale: (s) => fig.phase('out', s) });
          } else {
            stopBreath();
            fig.phase(null);
          }
        }
        fig.water(temp === 'cold' ? 0.9 : temp === 'air' ? 0 : 0.35, temp === 'cold' ? 3 : 5);
        text.classList.remove('in');
        void text.offsetWidth;
        text.textContent = line;
        text.classList.add('in');
      }, at),
    );
  }

  function teardown() {
    timers.forEach(clearTimeout);
    timers = [];
    stopBreath();
    release();
  }

  function finish() {
    teardown();
    bell('bowl');
    addMoment('practice', { label: 'ととのい' });
    stage.classList.remove('player');
    exitEl = exitRitual({
      title: 'ととのいました。',
      lines: ['その余韻を、もう少しだけ。', '何か湧いてきたら、すくっておきましょう。'],
      actions: [h('button', { class: 'btn btn-primary', id: 'tt-scoop', onclick: () => go('yuge') }, 'すくう'), h('button', { class: 'btn', onclick: back }, '閉じる')],
    });
    stage.replaceChildren(exitEl);
  }

  function close() {
    if (startedAt && Date.now() - startedAt > 30000) addMoment('practice', { label: 'ととのい' });
    teardown();
    back();
  }

  return () => {
    alive = false;
    teardown();
    exitEl?._cleanup?.();
  };
}
