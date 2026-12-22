// 「指を置く」── このアプリで唯一の、何もしないための操作。湯に浸かること。
// 指を置いているあいだだけ、周りが消え、湯が足もとから満ち、言葉が一つずつ現れる。

import { h } from '../ui.js';
import { breathLoop } from './breath.js';
import { entryRegions } from './body.js';
import { bell, haptic, unlockAudio, bathSound } from '../audio.js';
import { addMoment, settings } from '../store.js';
import { holdSequence, OUTWARD } from '../content.js';

const ENTER_MS = 550; // これより短い接触は「タップ」として扱う

export function pickOutward() {
  return OUTWARD[Math.floor(Math.random() * OUTWARD.length)];
}

/**
 * 指を置いているあいだ、インナーボディの図に光がひろがり、呼吸とともに満ちて広がる。
 * @param {HTMLElement} btn  指を置く要素
 * @param {{ figure: ReturnType<import('./body.js').bodyFigure>, line?: HTMLElement, scene?: { setLevel: (v: number, sec?: number) => void }, onEnter?: () => void, onRelease?: (heldMs:number) => void, onTap?: () => void }} opts
 * @returns {() => void} 後片付け
 */
export function attachHold(btn, { figure, line, scene, onEnter, onRelease, onTap } = {}) {
  let downAt = 0;
  let entered = false;
  let enterTimer = null;
  let restTimer = null;
  let lineTimers = [];
  let stopBreath = () => {};
  let stopSound = () => {};

  function showLine(text) {
    if (!line) return;
    line.classList.remove('in');
    void line.offsetWidth;
    line.textContent = text;
    line.classList.add('in');
  }

  function start(e) {
    if (downAt) return;
    unlockAudio();
    downAt = Date.now();
    if (e && e.pointerId != null) {
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    }
    btn.classList.add('is-pressing');
    clearTimeout(restTimer);
    enterTimer = setTimeout(enter, ENTER_MS);
  }

  function enter() {
    entered = true;
    document.body.classList.add('holding');
    figure.el.classList.remove('resting');
    figure.water?.(0.88, 18);
    scene?.setLevel(1, 18);
    bell('soft');
    stopSound = bathSound();
    haptic(20);
    stopBreath = breathLoop({
      delay: 400,
      onInhale: (sec) => {
        figure.phase('in', sec);
        haptic(14);
      },
      onExhale: (sec) => figure.phase('out', sec),
    });
    lineTimers = holdSequence(settings().bodyEntry).map(([at, regions, text]) =>
      setTimeout(() => {
        figure.light(regions);
        showLine(text);
      }, at),
    );
    onEnter?.();
  }

  function settle() {
    stopBreath();
    lineTimers.forEach(clearTimeout);
    lineTimers = [];
    document.body.classList.remove('holding');
    figure.phase(null);
    figure.water?.(0, 4);
    scene?.setLevel(0, 5);
    stopSound();
    restTimer = setTimeout(() => {
      figure.light(entryRegions(settings().bodyEntry));
      figure.el.classList.add('resting');
    }, 1800);
    if (line) {
      line.classList.remove('in');
      line.textContent = '';
    }
  }

  function end() {
    if (!downAt) return;
    const held = Date.now() - downAt;
    downAt = 0;
    clearTimeout(enterTimer);
    btn.classList.remove('is-pressing');
    if (!entered) {
      onTap?.();
      return;
    }
    entered = false;
    settle();
    if (held > 3000) addMoment('hold');
    bell('soft');
    onRelease?.(held);
  }

  btn.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    start(e);
  });
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('lostpointercapture', end);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      start();
    }
  });
  btn.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      end();
    }
  });

  return () => {
    clearTimeout(enterTimer);
    clearTimeout(restTimer);
    stopBreath();
    stopSound();
    lineTimers.forEach(clearTimeout);
    document.body.classList.remove('holding');
  };
}

/** 指を離したあとの最後のカット。湯上がりは、外の風にあたる。具体的な知覚を一つ。 */
export function showOutward({ ms = 9000 } = {}) {
  const el = h(
    'div',
    { class: 'outward', role: 'status' },
    h('p', { class: 'outward-title' }, '湯上がりです。'),
    h('p', { class: 'outward-line' }, pickOutward()),
  );
  const close = () => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 1200);
  };
  el.addEventListener('pointerdown', close, { once: true });
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const t = setTimeout(close, ms);
  return () => {
    clearTimeout(t);
    el.remove();
  };
}

/**
 * 湯船から上がったあと、ひとこと尋ねる。「何か、立ちのぼってきましたか。」
 * すくうなら湯けむりへ。そうでなければ、湯上がり（外へ）。
 */
export function showRise({ onScoop, onRest, ms = 20000 } = {}) {
  let closed = false;
  const close = (fn) => {
    if (closed) return;
    closed = true;
    clearTimeout(t);
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 700);
    fn?.();
  };
  const el = h(
    'div',
    { class: 'rise', role: 'dialog', 'aria-label': '湯けむり' },
    h('div', { class: 'rise-steam', 'aria-hidden': 'true' }, h('span'), h('span'), h('span')),
    h('p', { class: 'rise-title' }, '何か、立ちのぼってきましたか。'),
    h('p', { class: 'rise-note' }, '浮かんだ景色、言葉、色、ふしぎな思いつき。断片のままで。'),
    h(
      'div',
      { class: 'rise-actions' },
      h('button', { class: 'btn btn-primary', id: 'rise-scoop', onclick: () => close(onScoop) }, 'すくう'),
      h('button', { class: 'btn btn-quiet', id: 'rise-rest', onclick: () => close(onRest) }, 'ただ、いい湯だった'),
    ),
  );
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const t = setTimeout(() => close(onRest), ms);
  return () => {
    closed = true;
    clearTimeout(t);
    el.remove();
  };
}
