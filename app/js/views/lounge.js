// #lounge 遊 ── 湯上がり処。湯守が仕立てた作品が、ここに置かれる。読む、聴く、続きを頼む。
// 「いいね」も閲覧数もない。誰とも比べない。あなたから湧いたものが、形になって並んでいるだけ。

import { h, header } from '../ui.js';
import { go } from '../nav.js';
import { get } from '../store.js';
import { serials, excerpt } from '../lib/works.js';
import { relativeDay } from '../lib/day.js';
import { INSTRUMENTS } from '../lib/compose.js';
import { selection } from '../selection.js';

const KIND = { story: '読', poem: '詠', song: '聴', tune: '聴' };
const KIND_LABEL = { story: '掌編', poem: '詩', song: '歌', tune: '湯の花の旋律' };

function card(w, { label, note } = {}) {
  const color = w.source?.[0]?.color || '#7aa6a1';
  const lead = w.kind === 'song' || w.kind === 'tune' ? w.score?.mood || INSTRUMENTS[w.score?.instrument]?.label || '' : excerpt(w.body);
  return h(
    'li',
    null,
    h(
      'button',
      { class: 'work-card', 'data-id': w.id, style: { '--c': color }, onclick: () => go('work-' + w.id) },
      h('span', { class: 'work-kind', 'aria-hidden': 'true' }, KIND[w.kind] || '読'),
      h('span', { class: 'work-card-text' }, h('strong', null, w.title || '無題'), lead ? h('span', { class: 'work-lead' }, lead) : null, h('span', { class: 'work-meta' }, [label || KIND_LABEL[w.kind], note, relativeDay(w.t)].filter(Boolean).join('・'))),
    ),
  );
}

export function loungeView(root) {
  const works = get().works.slice().sort((a, b) => b.t - a.t);
  root.append(
    header(
      '湯上がり処',
      '湯守が仕立てた作品が、ここに置かれます。湧いたのはあなた、仕立てたのは湯守。',
      get().seeds.length
        ? h(
            'button',
            {
              class: 'btn btn-small btn-primary',
              id: 'lounge-ask',
              onclick: () => {
                selection.clear();
                go('yumori');
              },
            },
            '湯守に頼む',
          )
        : null,
    ),
  );

  if (!works.length) {
    root.append(
      h(
        'div',
        { class: 'page lounge-empty' },
        h('div', { class: 'lounge-noren', 'aria-hidden': 'true' }, h('span', null, '湯'), h('span', null, '上'), h('span', null, 'が'), h('span', null, 'り')),
        h('p', { class: 'empty-title' }, 'まだ、作品は置かれていません。'),
        h('p', { class: 'muted' }, '湯の花の池で湯の花を選び、湯守に頼むと、掌編・詩・歌になってここに届きます。AIがなくても、湯の花は旋律として鳴らせます。'),
        h('div', { class: 'exit-actions' }, h('button', { class: 'btn btn-primary', onclick: () => go(get().seeds.length ? 'spring' : 'yuge') }, get().seeds.length ? '湯の花の池へ' : 'すくう')),
      ),
    );
    return () => {};
  }

  const sers = serials(works).filter((s) => s.chapters.length > 1);
  const inSerial = new Set(sers.flatMap((s) => s.chapters.map((w) => w.id)));
  const reads = works.filter((w) => (w.kind === 'story' || w.kind === 'poem') && !inSerial.has(w.id));
  const songs = works.filter((w) => w.kind === 'song' || w.kind === 'tune');

  const page = h('div', { class: 'page lounge' });
  if (sers.length)
    page.append(
      h(
        'section',
        { class: 'group' },
        h('h2', { class: 'group-title' }, '連載', h('span', { class: 'group-note' }, '湯の花が足されるたび、物語が続きます')),
        h(
          'ul',
          { class: 'work-list' },
          sers.map((s) => card({ ...s.chapters.at(-1), title: s.title }, { label: '連載', note: `第${s.chapters.length}話まで` })),
        ),
      ),
    );
  if (reads.length) page.append(h('section', { class: 'group' }, h('h2', { class: 'group-title' }, '掌編と詩'), h('ul', { class: 'work-list' }, reads.map((w) => card(w)))));
  if (songs.length) page.append(h('section', { class: 'group' }, h('h2', { class: 'group-title' }, '歌'), h('ul', { class: 'work-list' }, songs.map((w) => card(w)))));
  page.append(h('p', { class: 'fine pad' }, '作品は、この端末の中だけに置かれています。見せたいときだけ、作品の画面から分けられます。'));
  root.append(page);
  return () => {};
}
