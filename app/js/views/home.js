// #home 湯船。指を置くと、湯が足もとから満ちる。上がったら「何か、立ちのぼってきましたか」。

import { h, ICONS, toast, fill } from '../ui.js';
import { bodyFigure, entryRegions } from './body.js';
import { mountScene, figureLines } from '../scene.js';
import { attachHold, showOutward, showRise } from './presence.js';
import { go } from '../nav.js';
import { get, settings, update, returnedLocker, flag, setFlag } from '../store.js';
import { craftJob, onCraft, clearCraft, leftOrder } from '../craft.js';
import { pickToday, daysAgo } from '../lib/today.js';
import { selection } from '../selection.js';
import { yugeFrom } from './yuge.js';
import { ENTRIES, YUKAGEN, TIME_BATHS } from '../content.js';
import { seasonFor } from '../lib/seasons.js';
import { partOfDay } from '../lib/day.js';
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

/** 湯守の仕立ての様子（仕立て中・できた・できなかった・途中で宿が閉じた）。なければ null。 */
function craftCard() {
  const job = craftJob();
  if (job?.status === 'busy')
    return h(
      'button',
      { class: 'today-card is-door is-brewing', id: 'today-brewing', onclick: () => go('yumori') },
      h('p', { class: 'eyebrow' }, '湯守'),
      h('strong', null, '仕立てています…'),
      h('span', null, '浸かって、お待ちください。離れても、仕立ては続きます。'),
    );
  if (job?.status === 'failed')
    return h('button', { class: 'today-card is-door', id: 'today-failed', onclick: () => go('yumori') }, h('p', { class: 'eyebrow' }, '湯守'), h('strong', null, '仕立てられませんでした'), h('span', null, job.error));
  const done = get().works.filter((w) => w.fresh).at(-1);
  if (done)
    return h(
      'button',
      {
        class: 'today-card is-door is-done',
        id: 'today-done',
        style: { '--c': done.source?.[0]?.color || '#7aa6a1' },
        onclick: () => {
          clearCraft();
          go('work-' + done.id);
        },
      },
      h('p', { class: 'eyebrow' }, '仕立てあがりました'),
      h('strong', null, done.title || '無題'),
      h('span', null, '湯上がりに、どうぞ。'),
    );
  const left = leftOrder();
  if (left) {
    const drop = () => update((st) => (st.order = null));
    return h(
      'section',
      { class: 'today-card', id: 'today-left' },
      h('p', { class: 'eyebrow' }, '湯守'),
      h('strong', null, '仕立ての途中で、宿が閉じました'),
      h('span', null, '頼んだ湯の花は、覚えています。'),
      h(
        'div',
        { class: 'today-actions' },
        h(
          'button',
          {
            class: 'btn btn-small btn-primary',
            id: 'today-again',
            onclick: () => {
              selection.set(left.ids);
              selection.setIntent({ form: left.form, tone: left.tone, length: left.length, serialId: left.serialId });
              drop();
              go('yumori');
            },
          },
          'もう一度頼む',
        ),
        h(
          'button',
          {
            class: 'btn btn-small btn-quiet',
            onclick: (e) => {
              drop();
              e.currentTarget.closest('.today-card').remove();
            },
          },
          'いまはいい',
        ),
      ),
    );
  }
  return null;
}

/** 今日の一湯: ホームに置く「次の一歩」は一枚だけ。 */
function todayCard(tb) {
  const craft = craftCard();
  if (craft) return craft;
  const st = get();
  const pick = pickToday({ seeds: st.seeds, works: st.works, now: Date.now(), timeBath: tb });
  if (pick.kind === 'letter') {
    const s = pick.seed;
    return h(
      'section',
      { class: 'today-card is-letter', id: 'today-letter', style: { '--c': s.color } },
      h('p', { class: 'eyebrow' }, `湯の花の便り ── ${daysAgo(pick.days)}のあなたから`),
      h('p', { class: 'today-seed' }, h('span', { class: 'seed-dot', 'aria-hidden': 'true' }), s.text),
      h(
        'div',
        { class: 'today-actions' },
        h(
          'button',
          {
            class: 'btn btn-small btn-primary',
            id: 'today-continue',
            onclick: () => {
              yugeFrom(s.text);
              go('yuge');
            },
          },
          '続きを湧かせる',
        ),
        h(
          'button',
          {
            class: 'btn btn-small btn-quiet',
            id: 'today-yumori',
            onclick: () => {
              selection.set([s.id]);
              selection.setIntent({});
              go('yumori');
            },
          },
          '湯守に仕立ててもらう',
        ),
      ),
    );
  }
  if (pick.kind === 'yuge')
    return h(
      'button',
      { class: 'today-card is-door', id: 'today-yuge', onclick: () => go('yuge') },
      h('p', { class: 'eyebrow' }, '今日の一湯'),
      h('strong', null, '湯けむりをすくう'),
      h('span', null, '浸かったあとに浮かんだものを、ひとことだけ。'),
    );
  return h(
    'button',
    { class: 'today-card is-door', id: 'today-bath', onclick: () => go(tb.to) },
    h('p', { class: 'eyebrow' }, '今日の一湯'),
    h('strong', null, `${tb.name} ── ${tb.title}`),
    h('span', null, `${tb.min}。いまの時刻に合う湯です。`),
  );
}

function door(label, sub, to, cls = '') {
  return h('button', { class: 'door ' + cls, onclick: () => go(to) }, h('span', { class: 'door-label' }, label), h('span', { class: 'door-sub' }, sub));
}

export function homeView(root) {
  const now = new Date();
  const s = settings();
  const season = seasonFor(now);
  const bath = bathFor(now);

  const entry = ENTRIES.find((e) => e.id === s.bodyEntry) || ENTRIES[0];
  const fig = bodyFigure('resting');
  fig.light(entryRegions(entry.id));
  const line = h('p', { class: 'hold-line', 'aria-live': 'polite' });
  const hint = h('p', { class: 'hold-hint' }, '指を置いて、湯に浸かる');
  const orbBtn = h('button', { class: 'figure-btn', 'aria-label': '指を置く（長押し）。湯に浸かり、体の内側を感じる' }, fig.el);
  const entryLink = h('button', { class: 'entry-link', onclick: () => go('body-entry') }, `入口: ${entry.label}`);
  let closeAfter = () => {};
  let scene = null;
  const detach = attachHold(orbBtn, {
    figure: fig,
    line,
    scene: { setLevel: (v, sec) => scene?.setLevel(v, sec) },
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

  // 仕立ての様子が変わったら、札だけを掛けかえる（書きかけの途中の文字では、掛けかえない）
  const slot = h('div', { class: 'today-slot', 'aria-live': 'polite' });
  let shown = '';
  const drawSlot = () => {
    const st = craftJob()?.status || '';
    if (st === shown && slot.childElementCount) return;
    shown = st;
    fill(slot, s.minimal ? craftCard() : todayCard(tb));
  };
  drawSlot();
  const offCraft = onCraft(drawSlot);

  if (s.minimal) {
    root.append(h('div', { class: 'home home-minimal hold-scope' }, top, h('h1', { class: 'sr-only', tabindex: '-1' }, '湯船'), lockerBanner(), center, slot));
  } else {
    const more = h(
      'details',
      { class: 'home-more', id: 'home-more', open: flag('homeMore') },
      h('summary', null, 'ほかの湯'),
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
    );
    more.addEventListener('toggle', () => setFlag('homeMore', more.open));
    root.append(h('div', { class: 'home hold-scope' }, top, h('h1', { class: 'sr-only', tabindex: '-1' }, '湯船'), lockerBanner(), center, slot, more));
  }
  scene = mountScene(figureLines(fig.el), { date: now });
  return () => {
    detach();
    closeAfter();
    offCraft();
    scene.destroy();
  };
}
