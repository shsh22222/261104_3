// 小さな DOM ヘルパー。利用者の書いた文字は必ずテキストノードとして入れる。

import { OUTWARD } from './content.js';

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'svg') el.innerHTML = v; // アプリ内の定数アイコンのみ
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv);
          else el.style[sk] = sv;
        }
      }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value' && 'value' in el) el.value = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** 中身を入れ替える。null や false は飛ばす（DOM の replaceChildren は "null" と書いてしまう）。 */
export function fill(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

let toastTimer = null;
/** ひとことの知らせ。長い文は、読み終わるまで置いておく。 */
export function toast(msg, ms = Math.max(2800, String(msg).length * 130)) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => (el.hidden = true), 400);
  }, ms);
}

/** 画面上部のタイトル行。 */
export function header(title, sub, right) {
  return h(
    'header',
    { class: 'page-head' },
    h('div', { class: 'page-head-text' }, h('h1', { class: 'page-title', tabindex: '-1' }, title), sub ? h('p', { class: 'page-sub' }, sub) : null),
    right || null,
  );
}

/** 没入画面の「閉じる」ボタン。 */
export function closeButton(onClick, label = '閉じる') {
  return h('button', { class: 'icon-btn close-btn', 'aria-label': label, onclick: onClick, svg: ICONS.close });
}

export function chip(label, { selected = false, onclick, id } = {}) {
  return h('button', { class: 'chip' + (selected ? ' is-on' : ''), 'aria-pressed': String(selected), onclick, id, type: 'button' }, label);
}

/** 練習の終わりの「湯上がり」（退出の儀式）。しばらくすると画面そのものが静かになる。 */
export function exitRitual({ title = '湯上がりです。', lines = [], actions = [], outward = true } = {}) {
  const el = h(
    'div',
    { class: 'exit' },
    h('p', { class: 'exit-title' }, title),
    lines.length ? h('p', { class: 'exit-lines' }, lines.map((l) => h('span', null, l))) : null,
    outward ? h('p', { class: 'exit-outward' }, OUTWARD[Math.floor(Math.random() * OUTWARD.length)]) : null,
    h('div', { class: 'exit-actions' }, actions),
    h('p', { class: 'exit-rest', 'aria-hidden': 'true' }, 'スマホを置いて、外の風に。'),
  );
  const timer = setTimeout(() => el.classList.add('resting'), 14000);
  el.addEventListener('pointerdown', () => {
    if (el.classList.contains('resting')) el.classList.remove('resting');
  });
  el._cleanup = () => clearTimeout(timer);
  return el;
}

export async function copyText(text, fallbackEl) {
  try {
    await navigator.clipboard.writeText(text);
    toast('コピーしました');
  } catch {
    if (fallbackEl) {
      const r = document.createRange();
      r.selectNodeContents(fallbackEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      toast('選択しました。長押しでコピーできます');
    }
  }
}

// ---- ファイルとして持ち出す ----
// PWA ではブラウザのダウンロード。claude.ai のプレビューでは、ページから直接は落とせないので、
// その場の downloads（見る人が確かめてから保存）に頼む。預けられる拡張子は決まっている。
const HOST_OK = ['txt', 'json', 'ics', 'png'];
let hostFiles = null;
let hostFilesAsked = false;

function hostUse(name) {
  try {
    if (typeof window.claude?.use === 'function') return Promise.resolve(window.claude.use(name)).catch(() => null);
  } catch {
    /* noop */
  }
  return Promise.resolve(null);
}

/** プレビューの保存口を、早めにつないでおく（クリックの中ですぐ呼べるように）。 */
export function warmFiles() {
  if (!window.__MA_PREVIEW || hostFilesAsked) return;
  hostFilesAsked = true;
  hostUse('downloads').then((d) => (hostFiles = d && typeof d.save === 'function' ? d : null));
}

const extOf = (name) => (String(name).match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();

/** この拡張子のファイルを、ここで持ち出せるか。プレビューで .mid などは出せない。 */
export function canSaveFile(name) {
  return !window.__MA_PREVIEW || HOST_OK.includes(extOf(name));
}

/**
 * ファイルとして持ち出す。クリックの中から呼ぶこと。
 * @returns {Promise<'saved'|'declined'|'busy'|'elsewhere'|'unavailable'>}
 */
export async function saveFile(name, data) {
  if (window.__MA_PREVIEW) {
    if (!hostFiles || !canSaveFile(name)) return 'unavailable';
    try {
      await hostFiles.save({ filename: name, data });
      return 'saved';
    } catch (e) {
      const code = e?.code;
      if (code === 'declined') return 'declined';
      if (code === 'rate_limited') return 'busy';
      if (code === 'host_unavailable') return 'elsewhere';
      return 'unavailable';
    }
  }
  try {
    const blob = data instanceof Blob ? data : new Blob([data]);
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'saved';
  } catch {
    return 'unavailable';
  }
}

/** 持ち出した結果を、ひとことで知らせる。 */
export function savedToast(result, savedMsg = '書き出しました。') {
  const msg = {
    saved: savedMsg,
    shared: null,
    declined: null,
    busy: '少し待ってから、もう一度どうぞ。',
    elsewhere: 'このアプリの中では保存できません。ブラウザかパソコンで開くと保存できます。',
    unavailable: window.__MA_PREVIEW ? 'このプレビューでは、ファイルに書き出せません。' : '書き出せませんでした。',
  }[result];
  if (msg) toast(msg);
}

const onPhone = () => /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 持ち出す。スマホでは共有シート（ホーム画面から開いた iPhone では、ふつうのダウンロードが効かないため）、ほかは保存。 */
export async function shareFile(data, name, type, title) {
  if (!data) return 'unavailable';
  if (!window.__MA_PREVIEW && onPhone()) {
    try {
      const file = new File([data], name, { type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return 'shared';
      }
    } catch (e) {
      if (e?.name === 'AbortError') return 'declined';
    }
  }
  return saveFile(name, data);
}
export const shareImage = (blob, name, title) => shareFile(blob, name, 'image/png', title);

/** 共有シート（なければコピー）。 */
export async function shareText({ title, text }, fallbackEl) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  await copyText(text, fallbackEl);
}

export const ICONS = {
  close:
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>',
  gear:
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 6v12M15 6v12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5l11 6.5-11 6.5z" fill="currentColor"/></svg>',
  voice:
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 10v4h3l4 3.5v-11L7 10z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M15 9.5c1.2 1.4 1.2 3.6 0 5M17.6 7.2c2.4 2.7 2.4 6.9 0 9.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
  mute:
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 10v4h3l4 3.5v-11L7 10z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 12c2.5-3.6 5.5-5.4 9-5.4s6.5 1.8 9 5.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M5 13.5l-1.2 1.7M9.2 15.4l-.6 2M14.8 15.4l.6 2M19 13.5l1.2 1.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  steam:
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M8 4c-1.4 1.6 1.4 2.6 0 4.2M12 3c-1.4 1.6 1.4 2.6 0 4.2M16 4c-1.4 1.6 1.4 2.6 0 4.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3.5 13.5c0 4 3.8 6.5 8.5 6.5s8.5-2.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3.5 13.5c2.2-.9 4.4.9 6.6 0s4.3.9 6.4 0 3.3-.4 4 0" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  spring:
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 3.5c2.6 3.3 4 5.6 4 7.4a4 4 0 0 1-8 0c0-1.8 1.4-4.1 4-7.4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M4 18.5c2.6-1.3 5.3-1.3 8 0s5.4 1.3 8 0" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  lounge:
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 6.5c2.8-.9 5.5-.6 8 1 2.5-1.6 5.2-1.9 8-1v11c-2.8-.9-5.5-.6-8 1-2.5-1.6-5.2-1.9-8-1z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 7.5v11" stroke="currentColor" stroke-width="1.4"/></svg>',
  play2: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M8 5.5l11 6.5-11 6.5z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/></svg>',
  arrow:
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
};
