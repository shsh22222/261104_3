// #practice 湯めぐり。ワークは、ひとつひとつが湯船。どれも数分で上がれる。

import { h, header, ICONS } from '../ui.js';
import { go } from '../nav.js';
import { PRACTICES, PORTALS, practiceMinutes, TEACHINGS, BOOKS, BATH_OF, INQUIRIES } from '../content.js';
import { pickDaily } from '../lib/day.js';

function row({ title, bath, sub, meta, onclick, cls = '', id }) {
  return h(
    'li',
    null,
    h(
      'button',
      { class: 'list-row ' + cls, onclick, id },
      bath ? h('span', { class: 'bath-tag', 'aria-hidden': 'true' }, bath) : null,
      h('span', { class: 'list-main' }, h('span', { class: 'list-title' }, bath ? h('span', { class: 'sr-only' }, bath + '、') : null, title), sub ? h('span', { class: 'list-sub' }, sub) : null),
      meta ? h('span', { class: 'list-meta' }, meta) : null,
      h('span', { class: 'list-arrow', svg: ICONS.arrow }),
    ),
  );
}

export function practiceView(root) {
  root.append(
    header('湯めぐり', 'ワークは、ひとつひとつが湯船です。どれも数分で上がれます。', h('button', { class: 'icon-btn', 'aria-label': '湯船へ', onclick: () => go('home'), svg: ICONS.close })),
  );

  root.append(
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, '内湯', h('span', { class: 'group-note' }, 'まず、ここから')),
      h(
        'ul',
        { class: 'list' },
        row({ bath: BATH_OF.totonoi, title: 'ととのい', sub: '締めて温め、ゆるめて冷まし、外気浴で味わう', meta: '3分', onclick: () => go('totonoi'), cls: 'is-feature' }),
        row({ bath: BATH_OF['breathe-with'], title: '呼吸とともに', sub: '吸うあいだ指を置き、吐くあいだ離す', meta: '2分', onclick: () => go('breathe-with') }),
        row({ bath: BATH_OF.breath, title: '意識的な一呼吸', sub: 'すべての湯の最小単位', meta: '10秒', onclick: () => go('breath') }),
        row({ bath: '湯口', title: '体の入口を選ぶ', sub: '手・足・お腹・胸・全身。感じやすい場所から', onclick: () => go('body-entry') }),
        row({ bath: BATH_OF.clouds, title: '思考の雲', sub: '書いた思考が、雲になって流れていく', meta: '2分', onclick: () => go('clouds') }),
        row({ bath: BATH_OF.sos, title: 'いま、揺れている', sub: 'のぼせたとき。イライラ、焦り、モヤモヤの中で', meta: '2分〜', onclick: () => go('sos'), cls: 'is-sos' }),
      ),
    ),
  );

  for (const portal of PORTALS) {
    const items = PRACTICES.filter((p) => p.portal === portal.id);
    if (!items.length) continue;
    root.append(
      h(
        'section',
        { class: 'group' },
        h('h2', { class: 'group-title' }, portal.title, h('span', { class: 'group-note' }, portal.note)),
        h(
          'ul',
          { class: 'list' },
          items.map((p) => row({ bath: BATH_OF[p.id], title: p.title, sub: p.sub, meta: `${practiceMinutes(p)}分`, onclick: () => go('play-' + p.id) })),
        ),
      ),
    );
  }

  const q = pickDaily(INQUIRIES);
  root.append(
    h(
      'section',
      { class: 'daily-card' },
      h('p', { class: 'eyebrow' }, '湯船で、ひとつだけ問う'),
      h('h2', { class: 'daily-title' }, q),
      h('p', { class: 'daily-note' }, '答えを考えずに。問いを置いたら、すぐ体の感じに戻ります。'),
      h('div', { class: 'daily-actions' }, h('button', { class: 'btn btn-quiet', onclick: () => go('inquiry') }, '問いとともに浸かる')),
    ),
    h(
      'section',
      { class: 'group' },
      h(
        'ul',
        { class: 'list' },
        row({ title: '宿の暮らし', sub: '日常の鐘、下駄箱、作務、今日を手放す、夜空', onclick: () => go('daily') }),
        row({ title: '教えの地図', sub: 'いま、エゴ、ペインボディ、受容などの要約', onclick: () => go('learn') }),
      ),
    ),
  );
}

export function learnView(root) {
  root.append(
    header(
      '教えの地図',
      '実践のための要約です。原著の言葉ではなく、私たちの言葉で書いています。',
      h('button', { class: 'icon-btn', 'aria-label': '湯めぐりに戻る', onclick: () => go('practice'), svg: ICONS.close }),
    ),
  );
  root.append(
    h(
      'div',
      { class: 'teachings' },
      TEACHINGS.map((t) =>
        h(
          'details',
          { class: 'teaching' },
          h('summary', null, h('span', null, t.title)),
          h('p', null, t.body),
          h('button', { class: 'btn btn-quiet btn-small', onclick: () => go(t.practice) }, '浸かってみる'),
        ),
      ),
    ),
  );
  root.append(
    h(
      'section',
      { class: 'group note-block' },
      h('h2', { class: 'group-title' }, '原著へ'),
      h('ul', { class: 'plain' }, BOOKS.map((b) => h('li', null, b))),
      h('p', { class: 'fine' }, 'このアプリは、エックハルト・トール氏および関係団体とは関係のない非公式のものです。'),
    ),
  );
}
