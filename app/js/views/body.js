// インナーボディの図。体の内側の「生きている感じ」を、やわらかな光として見せる。
// 光が当たる場所 = 注意を置く場所。吸う息で満ち、吐く息で広がる。

import { h, header, ICONS, chip } from '../ui.js';
import { go } from '../nav.js';
import { settings, setSetting } from '../store.js';
import { ENTRIES } from '../content.js';

export const REGIONS = ['head', 'chest', 'belly', 'arms', 'hands', 'legs', 'feet', 'whole'];

// [領域, cx, cy, r]
const SPOTS = [
  ['head', 100, 40, 24],
  ['chest', 100, 100, 30],
  ['belly', 100, 146, 30],
  ['arms', 58, 122, 20],
  ['arms', 142, 122, 20],
  ['hands', 45, 178, 22],
  ['hands', 155, 178, 22],
  ['legs', 87, 222, 22],
  ['legs', 113, 222, 22],
  ['feet', 85, 278, 20],
  ['feet', 115, 278, 20],
];

let uid = 0;

const SILHOUETTE = `<circle cx="100" cy="40" r="21"/>
    <rect x="72" y="68" width="56" height="106" rx="26"/>
    <path d="M74 80 L50 172" stroke-width="17" stroke-linecap="round"/>
    <path d="M126 80 L150 172" stroke-width="17" stroke-linecap="round"/>
    <path d="M89 168 L86 276" stroke-width="20" stroke-linecap="round"/>
    <path d="M111 168 L114 276" stroke-width="20" stroke-linecap="round"/>`;

// 湯の水面。周期100のゆるい波を、左右に流す。
const WAVE = 'M-200 8 Q-175 0 -150 8 T-100 8 T-50 8 T0 8 T50 8 T100 8 T150 8 T200 8 T250 8 T300 8 T350 8 T400 8 V330 H-200 Z';

function svg() {
  uid += 1;
  const g = `ibg${uid}`;
  const f = `ibf${uid}`;
  const m = `ibm${uid}`;
  const spots = SPOTS.map(([r, cx, cy, rad]) => `<circle class="glow" data-r="${r}" cx="${cx}" cy="${cy}" r="${rad}" fill="url(#${g})"/>`).join('');
  const sparks = [
    [62, 120], [138, 118], [48, 176], [152, 172], [92, 96], [110, 150], [86, 236], [116, 250], [100, 60], [76, 200], [126, 206], [100, 128],
  ]
    .map(([x, y], i) => `<circle class="spark" cx="${x}" cy="${y}" r="1.6" style="animation-delay:${(i * 0.37) % 2.2}s"/>`)
    .join('');
  return `<svg viewBox="0 0 200 300" aria-hidden="true">
  <defs>
    <radialGradient id="${g}"><stop offset="0" style="stop-color:var(--glow-core)" stop-opacity="1"/><stop offset=".45" style="stop-color:var(--glow-mid)" stop-opacity=".7"/><stop offset="1" style="stop-color:var(--glow-mid)" stop-opacity="0"/></radialGradient>
    <radialGradient id="${f}" cx="50%" cy="52%" r="55%"><stop offset="0" style="stop-color:var(--glow-mid)" stop-opacity=".55"/><stop offset="1" style="stop-color:var(--glow-mid)" stop-opacity="0"/></radialGradient>
    <mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="300"><g fill="#fff" stroke="#fff">${SILHOUETTE}</g></mask>
  </defs>
  <ellipse class="field" cx="100" cy="160" rx="96" ry="150" fill="url(#${f})"/>
  <g class="silhouette">
    ${SILHOUETTE}
  </g>
  <g class="water" mask="url(#${m})"><g class="water-level"><path class="water-body" d="${WAVE}"/></g></g>
  ${spots}
  <g class="sparks">${sparks}</g>
</svg>`;
}

/**
 * インナーボディの図（湯の図）をつくる。
 * light: 注意の場所を光らせる / phase: 呼吸に合わせて満ち、広がる / water: 湯の高さ（0〜1）/ temp: ととのいの温度（hot | cold | air | null）
 * @returns {{ el: HTMLElement, light: (regions: string|string[]) => void, phase: (p: 'in'|'out'|null, sec?: number) => void, water: (level: number, sec?: number) => void, temp: (t: string|null) => void }}
 */
export function bodyFigure(extraClass = '') {
  const el = h('div', { class: 'figure ' + extraClass, svg: svg() });
  const glows = [...el.querySelectorAll('.glow')];
  function light(regions) {
    const list = [].concat(regions || []);
    const whole = list.includes('whole');
    el.classList.toggle('is-whole', whole);
    for (const g of glows) g.classList.toggle('on', whole || list.includes(g.dataset.r));
  }
  function phase(p, sec = 4) {
    el.style.setProperty('--phase-dur', `${sec}s`);
    if (p) el.dataset.phase = p;
    else delete el.dataset.phase;
  }
  function water(level, sec = 10) {
    el.style.setProperty('--water-dur', `${sec}s`);
    el.style.setProperty('--water', String(Math.max(0, Math.min(1, level))));
  }
  function temp(t) {
    if (t) el.dataset.temp = t;
    else delete el.dataset.temp;
  }
  return { el, light, phase, water, temp };
}

/** 入口の領域（手から入る人、足から入る人…）。 */
export function entryRegions(entry) {
  return entry === 'whole' ? ['whole'] : [entry];
}

/** #body-entry 感じやすい入口を選ぶ。 */
export function entryView(root) {
  const fig = bodyFigure('figure-preview resting');
  const box = h('div', { class: 'chips' });
  const note = h('p', { class: 'body-text entry-note' });
  const draw = () => {
    const cur = settings().bodyEntry;
    const e = ENTRIES.find((x) => x.id === cur) || ENTRIES[0];
    fig.light(entryRegions(e.id));
    note.textContent = e.note;
    box.replaceChildren(
      ...ENTRIES.map((x) =>
        chip(x.label, {
          selected: x.id === cur,
          onclick: () => {
            setSetting('bodyEntry', x.id);
            draw();
          },
        }),
      ),
    );
  };
  draw();
  root.append(
    header('体の入口', 'インナーボディは、感じやすい場所から入ると深まりやすくなります。指を置くとき、ここから光がひろがります。', h('button', { class: 'icon-btn', 'aria-label': 'いまに戻る', onclick: () => go('home'), svg: ICONS.close })),
    h('div', { class: 'page entry' }, fig.el, box, note, h('p', { class: 'fine' }, '日によって感じやすい場所は変わります。いつでも変えられます。')),
  );
}
