// 湯船の景色の「設計図」。時刻・季節・その日の湯・月の満ち欠けから、色と置きものを決める（描くのは scene.js）。
// 色は、上に載る文字が読める濃さに収める（tests/unit/scenery.test.mjs が確かめる）。

const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // 基準の新月

/** 月の満ち欠け。0: 新月、0.25: 上弦、0.5: 満月、0.75: 下弦（平均朔望月による目安）。 */
export function moonPhase(date = new Date()) {
  const d = (date.getTime() - NEW_MOON) / 86400000 / SYNODIC;
  return d - Math.floor(d);
}

// sky: 上・中・地平 / hill: 遠・中・近 / water: 水面・底
const DARK = {
  dawn: { sky: ['#121a2b', '#33304a', '#8a5a52'], hill: ['#4b4152', '#2f3042', '#1a212d'] },
  morning: { sky: ['#132433', '#2c4a58', '#8b8468'], hill: ['#46595c', '#2c4048', '#182830'] },
  day: { sky: ['#122533', '#2a4d5e', '#668a8c'], hill: ['#466468', '#2b464e', '#182c34'] },
  evening: { sky: ['#161a2d', '#4c3044', '#b56a45'], hill: ['#6a4148', '#41303e', '#221f2c'] },
  night: { sky: ['#070c17', '#101c30', '#223449'], hill: ['#1c2b3d', '#142130', '#0c151f'] },
};
const LIGHT = {
  dawn: { sky: ['#dfe3ee', '#f1dfdf', '#f6c9b0'], hill: ['#d3c1c9', '#b9afbd', '#98a0ae'] },
  morning: { sky: ['#d8e8ef', '#e9f0ea', '#f7e3bd'], hill: ['#c3d3d2', '#a5bdbc', '#86a3a3'] },
  day: { sky: ['#cde3ee', '#e1eff2', '#f5f4e6'], hill: ['#bcd2d4', '#9dbcbf', '#7fa2a5'] },
  evening: { sky: ['#e2dfea', '#f3dccf', '#f3b78c'], hill: ['#d8b5ac', '#bb9da2', '#96899a'] },
  night: { sky: ['#cbd5e2', '#dae0e9', '#e9e6e2'], hill: ['#bcc8d4', '#a3b2c1', '#8799a9'] },
};
const WATER = { dark: ['#23505c', '#0a1a21'], light: ['#b4d6da', '#dcebee'] };

// 湯に浮かべるもの（季節湯に合わせて）
const FLOATS = {
  1: ['needle', '#4f7d5c'],
  2: ['leaf', '#cfd6b0'],
  3: ['leaf', '#7fa566'],
  4: ['petal', '#f0b8c6'],
  5: ['blade', '#6fae8c'],
  6: ['petal', '#eef3ea'],
  7: ['leaf', '#7fae72'],
  8: ['leaf', '#8fcfb6'],
  9: ['petal', '#e8c95c'],
  10: ['maple', '#d9793f'],
  11: ['fruit', '#ee9a3c'],
  12: ['fruit', '#f0cf4e'],
};

export function skyPart(date) {
  const h = date.getHours();
  if (h >= 4 && h < 6) return 'dawn';
  if (h >= 6 && h < 10) return 'morning';
  if (h >= 10 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'evening';
  return 'night';
}

/** 空から降るもの・舞うもの。何もない季節もある。 */
function fallFor(month, part) {
  if (month === 12 || month <= 2) return 'snow';
  if (month === 4) return 'petal';
  if ((month === 6 || month === 7) && part === 'night') return 'firefly';
  if (month === 10 || month === 11) return 'maple';
  return null;
}

export function parseHex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixHex(a, b, t) {
  const x = parseHex(a);
  const y = parseHex(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
/** "rgba(r, g, b, a)" → "#rrggbb" */
function rgbaHex(s) {
  const m = String(s).match(/[\d.]+/g) || [120, 186, 196];
  return '#' + m.slice(0, 3).map((v) => Math.round(Number(v)).toString(16).padStart(2, '0')).join('');
}

/**
 * @param {Date} date
 * @param {{ water: string }} bath その日の湯（lib/baths.js）
 * @param {boolean} dark 暗い画面か
 */
export function sceneryFor(date, bath, dark = true) {
  const month = date.getMonth() + 1;
  const part = skyPart(date);
  const p = (dark ? DARK : LIGHT)[part];
  const base = dark ? WATER.dark : WATER.light;
  const tint = rgbaHex(bath?.water);
  const [kind, color] = FLOATS[month];
  return {
    part,
    dark,
    sky: p.sky,
    hill: p.hill,
    water: [mixHex(base[0], tint, dark ? 0.13 : 0.24), mixHex(base[1], tint, dark ? 0.04 : 0.1)],
    moon: part === 'night' || part === 'dawn' ? moonPhase(date) : null,
    sun: part === 'morning' || part === 'evening',
    stars: dark && (part === 'night' || part === 'dawn'),
    fall: fallFor(month, part),
    float: { kind, color },
    lit: part === 'night' || part === 'evening' || part === 'dawn',
  };
}
