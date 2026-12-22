// 宿帳。端末内だけに保存する。送信はしない（AIに頼むときだけ、選んだものを、見せてから送る）。
// localStorage が使えない環境（プライベートブラウズ等）ではメモリだけで動く。
// 保存の鍵は「間 MA」の頃から変えていない（以前の設定や星を引き継ぐため）。

import { pruneMoments } from './lib/sky.js';
import { mergeById } from './lib/backup.js';

const KEY = 'ma.v1';
const API_KEY = 'yu.apikey'; // API キーは宿帳と別にしまう。書き出しにも含めない。
const SAMPLE_DAYS = 30;
const DAY = 86400000;

export const DEFAULT_SETTINGS = {
  bell: true,
  yuOto: true, // 浸かっているあいだの、湯の音
  volume: 0.7,
  voice: true,
  voiceRate: 0.9,
  haptics: true,
  theme: 'auto', // auto | dark | light
  fadeDays: 7, // 1 | 7 | 30
  showCounts: false,
  minimal: false,
  bodyEntry: 'hands', // インナーボディの入口: hands | feet | belly | chest | whole
  breathPace: 'calm', // calm | deep | even
  noren: true, // しばらくぶりに開いたとき、のれんをくぐる
  coolMin: 4, // 湯冷めのお知らせ（分）。0 で出さない
  aiModel: 'claude-opus-5-5',
  vertical: true, // 小説を縦書きで読む
};

function fresh() {
  return {
    v: 1,
    onboarded: false,
    settings: { ...DEFAULT_SETTINGS },
    anchors: ['phone', 'handwash', 'door'],
    moments: [],
    samples: [],
    seeds: [], // 湯の花（湧いたイメージ）。数えない。湯に還すまで残る
    works: [], // 湯守が仕立てた作品
    locker: [], // 脱衣所で預けた考えごと
    shitaku: [], // 宿入りの支度で、整えたもの
    flags: {}, // 一度だけの誘い（のれん掛けなど）や、畳んだ扉の開き具合
    order: null, // 仕立ての途中の頼みごと（宿が閉じても、もう一度頼めるように）
    lastSeen: 0,
  };
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const data = JSON.parse(raw);
    const base = fresh();
    return {
      ...base,
      ...data,
      settings: { ...base.settings, ...(data.settings || {}) },
      moments: Array.isArray(data.moments) ? data.moments : [],
      samples: Array.isArray(data.samples) ? data.samples : [],
      anchors: Array.isArray(data.anchors) ? data.anchors : base.anchors,
      seeds: Array.isArray(data.seeds) ? data.seeds : [],
      works: Array.isArray(data.works) ? data.works : [],
      locker: Array.isArray(data.locker) ? data.locker : [],
      shitaku: Array.isArray(data.shitaku) ? data.shitaku : [],
      flags: data.flags && typeof data.flags === 'object' ? { ...data.flags } : {},
      order: data.order && Array.isArray(data.order.ids) ? data.order : null,
    };
  } catch {
    return fresh();
  }
}

let state = read();
const listeners = new Set();
let unsaved = false;
let onUnsaved = null;

/** 宿帳に書き込めなかったとき（容量がいっぱい、プライベートブラウズなど）に、一度だけ知らせる。 */
export function whenUnsaved(fn) {
  onUnsaved = fn;
}
export const isUnsaved = () => unsaved;

// 同じ宿を二つのタブで開いているとき、あとから書いたほうが、もう片方の湯の花を消さないように
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = read();
    listeners.forEach((fn) => fn(state));
  });
}

let asked = false;
/** 端末の掃除で消されにくくしてもらう（対応している端末だけ。はじめて何かを残したときに一度）。 */
function askPersist() {
  if (asked) return;
  asked = true;
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    /* noop */
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    unsaved = false;
  } catch {
    // 保存できなくても動き続ける。ただし、黙ってはいない
    if (!unsaved) setTimeout(() => onUnsaved?.());
    unsaved = true;
  }
  listeners.forEach((fn) => fn(state));
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const get = () => state;

/** 一度だけの印（のれん掛けの誘いを出した、など）。 */
export const flag = (k) => !!state.flags?.[k];
export function setFlag(k, v = true) {
  state.flags = { ...(state.flags || {}), [k]: v };
  save();
}
export const settings = () => state.settings;

export function setSetting(key, value) {
  state.settings[key] = value;
  if (key === 'fadeDays') prune();
  save();
}

export function update(fn) {
  fn(state);
  save();
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** 在った瞬間を一つ、夜空に置く。 */
export function addMoment(type, extra = {}) {
  const m = { id: uid(), t: Date.now(), type };
  if (extra.label) m.label = String(extra.label).slice(0, 60);
  if (extra.text) m.text = String(extra.text).slice(0, 200);
  state.moments.push(m);
  prune();
  save();
  return m;
}

export function addSample(answer) {
  state.samples.push({ t: Date.now(), a: answer });
  prune();
  save();
}

/** 消えた星を消す。消えたものは、端末からも消える。 */
export function prune(now = Date.now()) {
  state.moments = pruneMoments(state.moments, now, state.settings.fadeDays);
  state.samples = state.samples.filter((s) => now - s.t < SAMPLE_DAYS * DAY);
}

// ---- 湯の花 ----

/** 湯の花を一つ、池に浮かべる。 */
export function addSeed(seed) {
  const s = {
    id: uid(),
    t: Date.now(),
    text: String(seed.text || '').slice(0, 400),
    color: /^#[0-9a-f]{6}$/i.test(seed.color || '') ? seed.color : '#7aa6a1',
    colorName: String(seed.colorName || '').slice(0, 12),
    tex: (seed.tex || []).map(String).slice(0, 3),
    ko: seed.ko || '',
    season: seed.season || '',
    part: seed.part || '',
    bath: seed.bath || '',
    ...(seed.from === 'gift' ? { from: 'gift' } : {}),
  };
  state.seeds.push(s);
  save();
  askPersist();
  return s;
}

/** 湯に還す（消える）。 */
export function removeSeed(id) {
  state.seeds = state.seeds.filter((s) => s.id !== id);
  save();
}

// ---- 作品 ----

export function addWork(work) {
  const w = { id: uid(), t: Date.now(), ...work };
  state.works.push(w);
  save();
  return w;
}

export function updateWork(id, patch) {
  const w = state.works.find((x) => x.id === id);
  if (w) Object.assign(w, patch);
  save();
  return w;
}

export function removeWork(id) {
  state.works = state.works.filter((w) => w.id !== id);
  save();
}

// ---- 貴重品ロッカー ----

/** 預かりものを入れる。木札の番号は、空いているものから。 */
export function addLocker(items, due) {
  const used = new Set(state.locker.map((l) => l.no));
  const added = items.map((it) => {
    let no = 1 + Math.floor(Math.random() * 48);
    for (let k = 0; used.has(no) && k < 60; k++) no = (no % 48) + 1;
    used.add(no);
    const l = { id: uid(), t: Date.now(), due, no, text: String(it.text).slice(0, 300), kind: it.kind || 'later', memo: it.memo || '', step: it.step || '' };
    state.locker.push(l);
    return l;
  });
  save();
  return added;
}

export function removeLocker(id) {
  state.locker = state.locker.filter((l) => l.id !== id);
  save();
}

export function updateLocker(id, patch) {
  const l = state.locker.find((x) => x.id === id);
  if (l) Object.assign(l, patch);
  save();
}

/** 戻ってきた預かりもの。 */
export function returnedLocker(now = Date.now()) {
  return state.locker.filter((l) => l.due <= now);
}

// ---- API キー（端末の中だけ）----

let memKey = '';
export function getKey() {
  try {
    return localStorage.getItem(API_KEY) || memKey;
  } catch {
    return memKey;
  }
}

export function setKey(k) {
  memKey = String(k || '').trim();
  try {
    if (memKey) localStorage.setItem(API_KEY, memKey);
    else localStorage.removeItem(API_KEY);
  } catch {
    /* メモリだけで持つ */
  }
}

export function touchSeen(now = Date.now()) {
  state.lastSeen = now;
  save();
}

export function exportJSON() {
  return JSON.stringify({ exportedAt: new Date().toISOString(), app: 'ゆ', ...state, order: undefined }, null, 2);
}

/** 書き出した宿帳を戻す。いまあるものは消さず、足りないものだけを足す。 */
export function importBackup(b) {
  state.seeds = mergeById(state.seeds, b.seeds);
  state.works = mergeById(state.works, b.works);
  state.locker = mergeById(state.locker, b.locker);
  save();
}

export function resetAll() {
  state = fresh();
  state.onboarded = true;
  setKey('');
  save();
}

prune();
