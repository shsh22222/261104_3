// #spring 湧 ── 湯の花の池。すくったイメージは、色のついた湯の花になって浮かぶ。古いものほど深く、淡く。
// 数は出さない。触れると、読める・鳴らせる・湯守に頼める・湯に還せる。

import { h, header, toast, fill, shareText } from '../ui.js';
import { giftUrl } from '../lib/gift.js';
import { shareBase } from '../lib/links.js';
import { go } from '../nav.js';
import { get, removeSeed } from '../store.js';
import { playScore } from '../music.js';
import { seedTune } from '../lib/compose.js';
import { flowerPlace } from '../lib/pool.js';
import { relativeDay } from '../lib/day.js';
import { selection, takeFresh, MAX_SELECT } from '../selection.js';

const SHOW = 60;
const PART = { morning: '朝', day: '昼', evening: '夕べ', night: '夜' };

export function seedMeta(s) {
  return [s.from === 'gift' ? 'おすそわけ' : null, s.colorName, ...(s.tex || []), [s.season, PART[s.part]].filter(Boolean).join('の'), s.ko, relativeDay(s.t)].filter(Boolean).join('・');
}

export function springView(root) {
  let mode = 'pool'; // pool | list
  let picking = false;
  let stopTune = () => {};
  let sheet = null;
  const fresh = takeFresh();

  const pickBar = h('div', { class: 'pick-bar', hidden: true });
  const body = h('div', { class: 'spring-body' });

  root.append(
    header(
      '湯の花',
      'すくったイメージは、湯の花になって浮かんでいます。古いものほど、深く。',
      h('button', { class: 'btn btn-small btn-primary', id: 'spring-scoop', onclick: () => go('yuge') }, 'すくう'),
    ),
    body,
    pickBar,
  );

  function seeds() {
    return get().seeds.slice().sort((a, b) => b.t - a.t);
  }

  function drawPickBar() {
    const n = selection.get().length;
    pickBar.hidden = !picking;
    pickBar.replaceChildren(
      h('p', { class: 'pick-note' }, n ? `${n}つ選んでいます（${MAX_SELECT}つまで）` : '湯守に渡す湯の花を、選んでください'),
      h('div', { class: 'pick-actions' }, h('button', { class: 'btn btn-small btn-quiet', onclick: () => setPicking(false) }, 'やめる'), h('button', { class: 'btn btn-small btn-primary', id: 'pick-go', disabled: !n, onclick: () => go('yumori') }, '湯守に頼む')),
    );
  }

  function setPicking(on) {
    picking = on;
    if (!on) selection.set([]);
    else selection.setIntent({}); // 池から選びはじめるときは、新しい仕立て
    draw();
  }

  function flower(s, now) {
    const p = flowerPlace(s.id, s.t, now);
    const picked = selection.get().includes(s.id);
    return h(
      'button',
      {
        class: 'flower' + (picked ? ' is-picked' : '') + (s.id === fresh ? ' is-fresh' : ''),
        'data-id': s.id,
        style: { left: p.x + '%', top: p.y + '%', '--c': s.color, '--size': p.size, '--delay': `-${p.delay}s`, opacity: p.opacity },
        'aria-label': `湯の花: ${s.text}`,
        'aria-pressed': picking ? String(picked) : null,
        onclick: () => {
          if (picking) {
            if (!selection.toggle(s.id) && selection.get().length >= MAX_SELECT) toast(`${MAX_SELECT}つまでにしましょう。`);
            draw();
          } else openSheet(s);
        },
      },
      h('span', { class: 'flower-petal', 'aria-hidden': 'true' }),
    );
  }

  function draw() {
    const list = seeds();
    const now = Date.now();
    drawPickBar();
    if (!list.length) {
      body.replaceChildren(
        h(
          'div',
          { class: 'empty-pool' },
          h('div', { class: 'pool pool-empty', 'aria-hidden': 'true' }),
          h('p', { class: 'empty-title' }, 'まだ、湯の花はありません。'),
          h('p', { class: 'muted' }, '湯船に浸かったあと、蒸し風呂のあと、散歩の途中。立ちのぼってきたものを、すくってみてください。'),
          h('button', { class: 'btn btn-primary', onclick: () => go('yuge') }, 'すくう'),
        ),
      );
      return;
    }
    const tools = h(
      'div',
      { class: 'spring-tools' },
      h('button', { class: 'chip' + (picking ? ' is-on' : ''), id: 'spring-pick', 'aria-pressed': String(picking), onclick: () => setPicking(!picking) }, '湯守に頼む湯の花を選ぶ'),
      h('button', { class: 'chip' + (mode === 'list' ? ' is-on' : ''), 'aria-pressed': String(mode === 'list'), onclick: () => ((mode = mode === 'list' ? 'pool' : 'list'), draw()) }, '底をさらう（一覧）'),
    );
    if (mode === 'list') {
      body.replaceChildren(
        tools,
        h(
          'ul',
          { class: 'seed-list' },
          list.map((s) => {
            const picked = selection.get().includes(s.id);
            return h(
              'li',
              null,
              h(
                'button',
                {
                  class: 'seed-row' + (picked ? ' is-picked' : ''),
                  'aria-pressed': picking ? String(picked) : null,
                  onclick: () => {
                    if (picking) {
                      selection.toggle(s.id);
                      draw();
                    } else openSheet(s);
                  },
                },
                h('span', { class: 'seed-dot', style: { '--c': s.color }, 'aria-hidden': 'true' }),
                h('span', { class: 'seed-row-text' }, h('strong', null, s.text), h('span', null, seedMeta(s))),
              ),
            );
          }),
        ),
      );
      return;
    }
    fill(
      body,
      tools,
      h(
        'div',
        { class: 'pool', role: 'group', 'aria-label': '湯の花の池' },
        h('div', { class: 'pool-surface', 'aria-hidden': 'true' }),
        list.slice(0, SHOW).map((s) => flower(s, now)),
      ),
      list.length > SHOW ? h('p', { class: 'fine pad' }, 'もっと深く沈んでいる湯の花は「底をさらう」から。') : null,
    );
  }

  function closeSheet() {
    stopTune();
    sheet?.remove();
    sheet = null;
  }

  function openSheet(s) {
    closeSheet();
    const playBtn = h(
      'button',
      {
        class: 'btn btn-small',
        id: 'sheet-play',
        onclick: () => {
          stopTune();
          playBtn.textContent = '鳴っています…';
          stopTune = playScore(seedTune(s), {
            onEnd: () => {
              playBtn.textContent = '鳴らす';
            },
          });
        },
      },
      '鳴らす',
    );
    const giftUrlEl = h('code', { class: 'url' });
    const giftBox = h('div', { class: 'gift-box', hidden: true }, h('p', { class: 'fine' }, 'この一行と色だけが、リンクに入ります。開かれたかどうかも、返事も、あなたには届きません。'), giftUrlEl);
    sheet = h(
      'div',
      { class: 'sheet', role: 'dialog', 'aria-label': '湯の花' },
      h('div', { class: 'sheet-scrim', onclick: closeSheet }),
      h(
        'div',
        { class: 'sheet-panel', style: { '--c': s.color } },
        h('span', { class: 'sheet-flower', 'aria-hidden': 'true' }),
        h('p', { class: 'sheet-text' }, s.text),
        h('p', { class: 'sheet-meta' }, seedMeta(s)),
        h(
          'div',
          { class: 'sheet-actions' },
          playBtn,
          h(
            'button',
            {
              class: 'btn btn-small btn-primary',
              id: 'sheet-yumori',
              onclick: () => {
                selection.set([s.id]);
                selection.setIntent({});
                closeSheet();
                go('yumori');
              },
            },
            '湯守に頼む',
          ),
          h(
            'button',
            {
              class: 'btn btn-small btn-quiet',
              id: 'sheet-gift',
              onclick: () => {
                const url = giftUrl(shareBase(!!window.__MA_PREVIEW, location.href), s);
                giftBox.hidden = false;
                giftUrlEl.textContent = url;
                shareText({ title: '湯の花のおすそわけ', text: `湯の花を、ひとつ。\n「${s.text}」\n\n${url}` }, giftUrlEl);
              },
            },
            'おすそわけ',
          ),
          h(
            'button',
            {
              class: 'btn btn-small btn-quiet',
              onclick: (e) => {
                const b = e.currentTarget;
                if (!b.dataset.sure) {
                  b.dataset.sure = '1';
                  b.textContent = '湯に還す（消えて、戻りません）';
                  return;
                }
                removeSeed(s.id);
                closeSheet();
                toast('湯の花は、湯に還りました。');
                draw();
              },
            },
            '湯に還す',
          ),
        ),
        giftBox,
        h('button', { class: 'link-btn', onclick: closeSheet }, '閉じる'),
      ),
    );
    document.body.append(sheet);
    requestAnimationFrame(() => sheet?.classList.add('show'));
  }

  if (selection.get().length) picking = true;
  draw();
  return () => {
    closeSheet();
  };
}
