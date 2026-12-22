// 湯の時刻: 毎日この時刻に「湯が沸いています」。呼ぶのはアプリではなく、自分で決めた約束（カレンダーの予定）。

import { h, shareFile, savedToast } from '../ui.js';
import { flag, setFlag, addMoment } from '../store.js';
import { buildDailyICS } from '../lib/ics.js';
import { appUrl } from './daily.js';
import { shareBase } from '../lib/links.js';

const CHOICES = [
  ['07:00', '朝、起きたら'],
  ['12:30', '昼休みに'],
  ['21:30', '湯上がりに'],
  ['23:00', '眠る前に'],
];

/** @param {{ compact?: boolean }} opts */
export function yuTimeCard({ compact = false } = {}) {
  const timeInput = h('input', { type: 'time', id: 'yutime-at', value: '21:30', 'aria-label': '湯の時刻' });
  const chips = CHOICES.map(([t, label]) =>
    h(
      'button',
      {
        class: 'chip',
        type: 'button',
        onclick: (e) => {
          timeInput.value = t;
          chips.forEach((c) => c.classList.toggle('is-on', c === e.currentTarget));
        },
      },
      label,
    ),
  );
  return h(
    'section',
    { class: 'yutime-card' + (compact ? ' is-compact' : ''), id: 'yutime' },
    h('h2', { class: 'group-title' }, '湯の時刻', h('span', { class: 'group-note' }, '毎日、湯を沸かしておく')),
    h('p', { class: 'body-text' }, 'この時刻に、カレンダーが「湯が沸いています」と知らせます。押すと、そのまま宿へ。通知の許可も、サーバーもいりません。'),
    h('div', { class: 'chips' }, chips),
    h(
      'div',
      { class: 'yutime-row' },
      timeInput,
      h(
        'button',
        {
          class: 'btn btn-small',
          id: 'yutime-save',
          onclick: async () => {
            const [hh, mm] = (timeInput.value || '21:30').split(':').map(Number);
            const ics = buildDailyICS({ hour: hh, minute: mm, appUrl: shareBase(!!window.__MA_PREVIEW, appUrl()) });
            const r = await shareFile(ics, 'yu-jikoku.ics', 'text/calendar', '湯の時刻');
            if (r === 'saved' || r === 'shared') {
              setFlag('yuTime');
              addMoment('practice', { label: '湯の時刻を決めた' });
            }
            savedToast(r, 'カレンダーの予定を書き出しました。開いて、追加してください。');
          },
        },
        'カレンダーに置く',
      ),
    ),
  );
}
