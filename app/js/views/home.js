// #home 湯船。指を置くと、湯が足もとから満ちる。上がったら「何か、立ちのぼってきましたか」。

import { h, ICONS, toast } from '../ui.js';
import { bodyFigure, entryRegions } from './body.js';
import { attachHold, showOutward, showRise } from './presence.js';
import { go } from '../nav.js';
import { settings, returnedLocker } from '../store.js';
import { ENTRIES, YUKAGEN, TIME_BATHS } from '../content.js';
import { seasonFor } from '../lib/seasons.js';
import { partOfDay, skyTone } from '../lib/day.js';
import { bathFor } from '../lib/baths.js';

function lockerBanner() {
  const back = returnedLocker();
  if (!back.length) return null;
  const nos = back
    .slice(0, 3)
    .map((l) => `${l.no}番`)
    .join('・');
  return h(
    'button',
    { class: 'locker-banner', onclick: () => go('datsui') },
    h('span', { class: 'kifuda', 'aria-hidden': 'true' }, back[0].no),
    h('span', { class: 'locker-banner-text' }, h('strong', null, 'お預かりものが戻っています'), h('span', null, `木札 ${nos}${back.length > 3 ? ' ほか' : ''}`)),
    h('span', { svg: ICONS.arrow }),
  );
}

function yukagen() {
  const out = h('div', { class: 'yukagen-out', 'aria-live': 'polite' });
  const chips = YUKAGEN.map((y) =>
    h(
      'button',
      {
        class: 'yukagen-chip',
        'data-y': y.id,
        'aria-pressed': 'false',
        onclick: (e) => {
          chips.forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget)));
          out.replaceChildren(
            h('p', { class: 'yukagen-note' }, y.note),
            h(
              'button',
              {
                class: 'btn btn-small',
                onclick: () => {
                  if (y.to) go(y.to);
                  else {
                    document.querySelector('.figure-btn')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    toast('湯船に、指を置いたままで。');
                  }
                },
              },
              y.cta,
            ),
          );
        },
      },
      h('span', { class: 'yukagen-label' }, y.label),
      h('span', { class: 'yukagen-sub' }, y.sub),
    ),
  );
  return h('section', { class: 'yukagen', 'aria-label': '湯加減' }, h('p', { class: 'eyebrow' }, '湯加減はいかがですか'), h('div', { class: 'yukagen-row' }, chips), out);
}

function door(label, sub, to, cls = '') {
  return h('button', { class: 'door ' + cls, onclick: () => go(to) }, h('span', { class: 'door-label' }, label), h('span', { class: 'door-sub' }, sub));
}

export function homeView(root) {
  const now = new Date();
  const s = settings();
  const season = seasonFor(now);
  const bath = bathFor(now);
  root.style.setProperty('--now-glow', skyTone(now).glow);

  const entry = ENTRIES.find((e) => e.id === s.bodyEntry) || ENTRIES[0];
  const fig = bodyFigure('resting');
  fig.light(entryRegions(entry.id));
  const line = h('p', { class: 'hold-line', 'aria-live': 'polite' });
  const hint = h('p', { class: 'hold-hint' }, '指を置いて、湯に浸かる');
  const orbBtn = h('button', { class: 'figure-btn', 'aria-label': '指を置く（長押し）。湯に浸かり、体の内側を感じる' }, fig.el, h('span', { class: 'steam-rise', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
  const entryLink = h('button', { class: 'entry-link', onclick: () => go('body-entry') }, `入口: ${entry.label}`);
  let closeAfter = () => {};
  const detach = attachHold(orbBtn, {
    figure: fig,
    line,
    onTap: () => toast('指を置いたまま、待ってみてください。'),
    onRelease: (held) => {
      if (held <= 2500) return;
      if (held > 12000)
        closeAfter = showRise({
          onScoop: () => go('yuge'),
          onRest: () => (closeAfter = showOutward()),
        });
      else closeAfter = showOutward();
    },
  });

  const top = h(
    'div',
    { class: 'home-top' },
    h(
      'p',
      { class: 'home-date' },
      h('span', { class: 'home-day' }, `${now.getMonth() + 1}月${now.getDate()}日`),
      h('span', { class: 'fuda', title: bath.scent }, `本日 ${bath.name}`),
      h('span', { class: 'home-ko' }, season.ko),
    ),
    h('button', { class: 'icon-btn', 'aria-label': '帳場（設定）', onclick: () => go('prefs'), svg: ICONS.gear }),
  );

  const center = h('div', { class: 'home-center hold-keep' }, orbBtn, line, h('div', { class: 'hold-meta' }, hint, entryLink));
  const tb = TIME_BATHS[partOfDay(now)];

  if (s.minimal) {
    root.append(h('div', { class: 'home home-minimal hold-scope' }, top, h('h1', { class: 'sr-only', tabindex: '-1' }, '湯船'), lockerBanner(), center));
  } else {
    root.append(
      h(
        'div',
        { class: 'home hold-scope' },
        top,
        h('h1', { class: 'sr-only', tabindex: '-1' }, '湯船'),
        lockerBanner(),
        center,
        yukagen(),
        h(
          'div',
          { class: 'doors' },
          door('脱衣所', '考えごとを預ける', 'datsui', 'is-datsui'),
          door('蒸し風呂', 'ととのう（3分）', 'totonoi'),
          door('湯けむり', 'イメージをすくう', 'yuge'),
          door(tb.name, `${tb.title}（${tb.min}）`, tb.to),
        ),
        h(
          'div',
          { class: 'side-doors' },
          h('button', { class: 'side-door', onclick: () => go('practice') }, '湯めぐり'),
          h('button', { class: 'side-door', onclick: () => go('daily') }, '宿の暮らし'),
          h('button', { class: 'side-door is-sos', onclick: () => go('sos') }, 'のぼせたら'),
        ),
        h(
          'section',
          { class: 'season', 'aria-label': '今日の湯' },
          h('p', { class: 'eyebrow' }, '今日の湯'),
          h('p', { class: 'season-name' }, h('ruby', null, bath.name, h('rt', null, bath.kana))),
          h('p', { class: 'season-gloss' }, `${bath.scent}。${bath.special ? bath.special : ''}`),
          h('p', { class: 'season-gloss season-ko' }, h('ruby', null, season.ko, h('rt', null, season.koKana)), `（七十二候） ${season.gloss}頃。`),
        ),
      ),
    );
  }
  return () => {
    detach();
    closeAfter();
  };
}
