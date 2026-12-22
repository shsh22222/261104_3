// #welcome はじめての宿入り ＝ 一番湯。説明はしない。やってもらって、あとで名前を知る。
// のれん → 湯船に指を置く → 「いま、何が浮かびましたか」→ その言葉が、その場で曲になって鳴る。
// 最初の60秒で、自分の作品が一つできる（AI がなくても、端末の中だけで）。

import { h, toast, ICONS } from '../ui.js';
import { go } from '../nav.js';
import { update, addSeed, addWork, addMoment } from '../store.js';
import { bell, unlockAudio, haptic } from '../audio.js';
import { bodyFigure, entryRegions } from './body.js';
import { attachHold } from './presence.js';
import { mountScene, figureLines } from '../scene.js';
import { micButton } from '../voice.js';
import { inAppNote } from '../install.js';
import { playScore } from '../music.js';
import { seedTune } from '../lib/compose.js';
import { sourceOf } from '../lib/works.js';
import { bathFor } from '../lib/baths.js';
import { seasonFor } from '../lib/seasons.js';
import { partOfDay, seasonWord } from '../lib/day.js';
import { COLORS } from '../content.js';

// 浮かばない人に差し出す、三つの入口
const EXAMPLES = ['いま聞こえている、いちばん遠い音', '今日いちばん長く見ていた色', '子どものころの、夏の匂い'];
// 季節湯の色に近い湯の花の色
const BATH_COLOR = { 1: '若竹', 2: '白練', 3: '若竹', 4: '桜', 5: '浅葱', 6: '若竹', 7: '桜', 8: '浅葱', 9: '山吹', 10: '山吹', 11: '山吹', 12: '柚子' };

export function welcomeView(root) {
  const stage = h('div', { class: 'stage welcome hold-scope' });
  root.append(stage);
  let detach = () => {};
  let stopTune = () => {};
  let scene = null;
  const now = new Date();
  const bath = bathFor(now);

  const finish = (to = 'home') => {
    stopTune();
    update((st) => (st.onboarded = true));
    go(to);
  };

  /** 景色を敷きなおす（段が変わるたびに、水面の高さが変わるので）。 */
  function lay(lines) {
    scene?.destroy();
    scene = lines ? mountScene(lines, { date: now }) : null;
  }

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
      h('p', { class: 'fine' }, `本日は${bath.name}。のれんに触れて、どうぞ中へ。`),
      inAppNote() || '',
      h('button', { class: 'link-btn', onclick: () => finish() }, 'とばす'),
    );
    lay(() => {
      const y = Math.round(curtain.getBoundingClientRect().bottom + 14);
      return { rest: y, full: y };
    });
    curtain.addEventListener('click', () => {
      unlockAudio();
      bell('soft');
      curtain.classList.add('is-open');
      setTimeout(soak, 900);
    });
  }

  function soak() {
    const line = h('p', { class: 'hold-line', 'aria-live': 'polite' });
    const fig = bodyFigure('resting');
    fig.light(entryRegions('hands'));
    const btn = h('button', { class: 'figure-btn', id: 'welcome-orb', 'aria-label': '湯に指を置く（長押し）' }, fig.el);
    stage.replaceChildren(
      h('p', { class: 'eyebrow welcome-step' }, '一番湯'),
      h('h1', { class: 'welcome-lead', tabindex: '-1' }, '湯船に指を置いて、そのままに。'),
      h('div', { class: 'home-center hold-keep' }, btn, line),
      h('p', { class: 'fine' }, '湯が肩まで来たら、指を離してください。'),
      h('button', { class: 'link-btn', onclick: () => finish() }, 'とばす'),
    );
    stage.querySelector('h1')?.focus({ preventScroll: true });
    lay(figureLines(fig.el));
    detach = attachHold(btn, {
      figure: fig,
      line,
      scene,
      onTap: () => toast('指を置いたまま、待ってみてください。'),
      onRelease: (held) => {
        if (held < 3500) {
          toast('もう少しだけ、浸かっていましょう。');
          return;
        }
        detach();
        lay(null);
        word();
      },
    });
  }

  function word() {
    const ta = h('textarea', { id: 'welcome-word', class: 'yuge-text', rows: '2', maxlength: '120', placeholder: `たとえば: ${bath.odai}`, 'aria-label': 'いま、浮かんだもの' });
    const partial = h('p', { class: 'mic-partial', 'aria-live': 'polite' });
    const mic = micButton({
      onPartial: (t) => (partial.textContent = t),
      onFinal: (t) => {
        partial.textContent = '';
        ta.value = (ta.value.trim() ? ta.value.trim() + ' ' : '') + t.trim();
      },
    });
    const ex = [bath.odai, ...EXAMPLES].map((t) =>
      h(
        'button',
        {
          class: 'chip',
          onclick: () => {
            ta.value = t;
            ta.focus();
          },
        },
        t,
      ),
    );
    stage.replaceChildren(
      h('div', { class: 'yuge-steam', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')),
      h('p', { class: 'eyebrow welcome-step' }, '湯けむり'),
      h('h1', { class: 'welcome-title', tabindex: '-1' }, 'いま、何が浮かびましたか。'),
      h('p', { class: 'muted' }, '意味が通らなくていい。ひとことだけ。'),
      h('div', { class: 'yuge-field' }, ta),
      h('div', { class: 'mic-row' }, mic, partial),
      h('details', { class: 'welcome-ex' }, h('summary', null, '浮かばないときは'), h('div', { class: 'chips' }, ex)),
      h(
        'div',
        { class: 'exit-actions' },
        h(
          'button',
          {
            class: 'btn btn-primary',
            id: 'welcome-scoop',
            onclick: () => {
              const text = ta.value.trim();
              if (!text) {
                toast('ひとことだけでも。浮かばなければ、下の入口から。');
                ta.focus();
                return;
              }
              mic._stop?.();
              made(text);
            },
          },
          'すくう',
        ),
      ),
      h('button', { class: 'link-btn', onclick: () => finish() }, 'とばす'),
    );
    stage.querySelector('h1')?.focus({ preventScroll: true });
  }

  function made(text) {
    const color = COLORS.find((c) => c.name === BATH_COLOR[now.getMonth() + 1]) || COLORS[3];
    const season = seasonFor(now);
    const seed = addSeed({ text, color: color.hex, colorName: color.name, tex: [], ko: season.ko, season: seasonWord(now), part: partOfDay(now), bath: bath.name });
    const score = seedTune(seed);
    const work = addWork({ kind: 'tune', title: score.title, score, seeds: [seed.id], source: sourceOf([seed]), via: 'local', ichiban: true });
    addMoment('practice', { label: '一番湯で、最初の旋律' });
    haptic([8, 30, 8]);
    update((st) => (st.onboarded = true));

    const notes = score.melody.map((n) => h('span', { class: 'note-dot' + (n.d == null ? ' is-rest' : ''), style: { '--d': n.d == null ? 0 : n.d, '--b': n.b }, 'aria-hidden': 'true' }));
    let lit = null;
    const playBtn = h('button', { class: 'play-big', id: 'welcome-play', 'aria-label': 'もう一度鳴らす', svg: ICONS.play2, onclick: play });
    function play() {
      stopTune();
      playBtn.classList.add('is-on');
      stopTune = playScore(score, {
        onNote: (i) => {
          lit?.classList.remove('is-lit');
          lit = notes[i];
          lit?.classList.add('is-lit');
        },
        onEnd: () => {
          lit?.classList.remove('is-lit');
          playBtn.classList.remove('is-on');
        },
      });
    }
    stage.replaceChildren(
      h('p', { class: 'eyebrow welcome-step' }, '湯の花の旋律'),
      h('h1', { class: 'welcome-title', tabindex: '-1' }, 'あなたの言葉が、曲になりました。'),
      h('p', { class: 'welcome-seed', style: { '--c': color.hex } }, h('span', { class: 'seed-dot', 'aria-hidden': 'true' }), text),
      h('div', { class: 'player-box', style: { '--c': color.hex } }, playBtn, h('div', { class: 'yuzumen', 'aria-hidden': 'true' }, notes)),
      h('p', { class: 'muted' }, '同じ言葉からは、いつも同じ曲が鳴ります。世界に一つの、あなたの旋律です。'),
      h('p', { class: 'welcome-lines' }, h('span', null, '浸かる。すくう。仕立てる。'), h('span', null, 'いまのが、この宿のぜんぶです。')),
      h('div', { class: 'exit-actions' }, h('button', { class: 'btn btn-primary', id: 'welcome-start', onclick: () => finish('work-' + work.id) }, '作品を受け取る')),
    );
    stage.querySelector('h1')?.focus({ preventScroll: true });
    bell('soft');
    setTimeout(play, 600);
  }

  noren();
  return () => {
    detach();
    stopTune();
    scene?.destroy();
  };
}
