// 湯守の仕事場。頼んだ仕立ては、画面を離れても続く。待たせない・急かさない・なくさない。
// 仕立ては一度に一つ。途中で宿が閉じても、頼んだこと（湯の花と形）は宿帳に残り、もう一度頼める。

import { get, update, addWork, updateWork } from './store.js';
import { craftText, craftJSON } from './ai.js';
import { keepAwake, bell } from './audio.js';
import { normalizeScore } from './lib/compose.js';
import { parseTitled } from './lib/prompts.js';
import { serials, sourceOf } from './lib/works.js';

let job = null;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn(job));

/** いまの仕立て。{ order, status: 'busy'|'done'|'failed', text, error, workId } または null */
export const craftJob = () => job;
export const isCrafting = () => job?.status === 'busy';
export function onCraft(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** 連載の続きなら、話数と物語の名前を付ける。 */
function serialFields(order, title) {
  if (order.form !== 'serial') return {};
  const ser = serials(get().works).find((x) => x.id === order.serialId);
  if (!ser) return {};
  const root = ser.chapters[0];
  if (!root.serialId) updateWork(root.id, { serialId: ser.id, chapter: 1, serialTitle: root.title });
  return { serialId: ser.id, chapter: Math.max(...ser.chapters.map((w, i) => w.chapter || i + 1)) + 1, serialTitle: ser.title || title };
}

/** 仕立てあがった文章・楽譜を、湯上がり処に置く。 */
export function placeWork(order, seeds, fields) {
  return addWork({ seeds: order.ids, source: sourceOf(seeds), tone: order.tone, ...fields, ...(fields.kind === 'story' ? serialFields(order, fields.title) : {}) });
}

export function placeText(order, seeds, text, via, truncated = false) {
  const parsed = parseTitled(text);
  return placeWork(order, seeds, {
    kind: order.form === 'poem' ? 'poem' : 'story',
    title: parsed.title,
    body: parsed.body + (truncated ? '\n\n（湯守の筆は、ここで止まりました）' : ''),
    summary: parsed.summary,
    via,
  });
}

/**
 * 仕立てを始める。
 * @param {{ ids: string[], form: string, tone: string, length: string, serialId?: string }} order
 * @param {object[]} seeds
 * @param {{ system: string, user: string, schema?: object }} prompt
 */
export async function startCraft(order, seeds, prompt) {
  if (isCrafting()) return;
  const ctl = new AbortController();
  const me = { order, status: 'busy', text: '', error: '', workId: null, ctl };
  job = me;
  update((st) => (st.order = { ...order, t: Date.now() }));
  tell();
  const release = keepAwake();
  try {
    let work;
    if (order.form === 'song') {
      const { value, via } = await craftJSON({ ...prompt, signal: ctl.signal, effort: 'high' });
      const score = normalizeScore(value);
      if (!score) throw new Error('楽譜がうまく届きませんでした。もう一度どうぞ。');
      if (job !== me) return;
      work = placeWork(order, seeds, { kind: 'song', title: score.title, body: score.lyrics.join('\n'), score, via });
    } else {
      const { text, via, truncated } = await craftText({
        ...prompt,
        signal: ctl.signal,
        effort: 'high',
        onText: (t) => {
          me.text = t;
          if (job === me) tell();
        },
      });
      if (job !== me) return;
      work = placeText(order, seeds, text, via, truncated);
    }
    updateWork(work.id, { fresh: true });
    me.status = 'done';
    me.workId = work.id;
    if (!document.body.classList.contains('holding')) bell('soft'); // 浸かっている人は、起こさない
  } catch (e) {
    if (job !== me) return;
    me.status = 'failed';
    me.error = e?.message || '湯守に届きませんでした。';
  } finally {
    release.then((fn) => fn()).catch(() => {});
    if (job === me) {
      update((st) => (st.order = null));
      tell();
    }
  }
}

/** 頼んだ仕立てをやめる。 */
export function cancelCraft() {
  const j = job;
  job = null;
  update((st) => (st.order = null));
  j?.ctl.abort();
  tell();
}

/** 終わった仕立て（できた・できなかった）を、片づける。 */
export function clearCraft() {
  if (job && job.status !== 'busy') job = null;
}

/** 仕立ての途中で宿が閉じて、残っている頼みごと。 */
export function leftOrder() {
  const o = get().order;
  if (!o || isCrafting()) return null;
  return o.ids?.some((id) => get().seeds.some((s) => s.id === id)) ? o : null;
}
