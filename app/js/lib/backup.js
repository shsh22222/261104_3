// 宿帳（書き出したファイル）を読み、確かめる。知らない形・危ない値は通さない。純粋関数。

import { normalizeScore } from './compose.js';

const HEX = /^#[0-9a-f]{6}$/i;
const ID = /^[a-z0-9]{1,40}$/;
const KINDS = ['story', 'poem', 'song', 'tune'];
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const time = (v) => (Number.isFinite(v) && v > 0 && v < 8.64e15 ? v : null);
const list = (v, max = 20000) => (Array.isArray(v) ? v.slice(0, max) : []);
const color = (v) => (HEX.test(v || '') ? v : '#7aa6a1');
const tex = (v) => list(v, 3).filter((x) => typeof x === 'string').map((x) => x.slice(0, 12));

function seed(s) {
  const t = time(s?.t);
  const text = str(s?.text, 400).trim();
  if (!t || !text || !ID.test(s.id || '')) return null;
  return {
    id: s.id,
    t,
    text,
    color: color(s.color),
    colorName: str(s.colorName, 12),
    tex: tex(s.tex),
    ko: str(s.ko, 20),
    season: str(s.season, 12),
    part: str(s.part, 12),
    bath: str(s.bath, 20),
    ...(s.from === 'gift' ? { from: 'gift' } : {}),
  };
}

function source(s) {
  const text = str(s?.text, 400);
  return text ? { id: ID.test(s.id || '') ? s.id : '', t: time(s.t) || 0, text, color: color(s.color), colorName: str(s.colorName, 12), tex: tex(s.tex) } : null;
}

function work(w) {
  const t = time(w?.t);
  if (!t || !ID.test(w.id || '') || !KINDS.includes(w.kind)) return null;
  const score = w.kind === 'song' || w.kind === 'tune' ? normalizeScore(w.score) : null;
  if ((w.kind === 'song' || w.kind === 'tune') && !score) return null;
  const out = {
    id: w.id,
    t,
    kind: w.kind,
    title: str(w.title, 80) || '無題',
    body: str(w.body, 200000),
    summary: str(w.summary, 400),
    seeds: list(w.seeds, 5).filter((x) => ID.test(x || '')),
    source: list(w.source, 5).map(source).filter(Boolean),
    via: ['artifact', 'key', 'paste', 'local'].includes(w.via) ? w.via : '',
    tone: str(w.tone, 20),
  };
  if (score) out.score = score;
  if (ID.test(w.serialId || '')) {
    out.serialId = w.serialId;
    out.serialTitle = str(w.serialTitle, 80);
    out.chapter = Number.isInteger(w.chapter) && w.chapter > 0 ? w.chapter : 1;
  }
  return out;
}

function locker(l) {
  const t = time(l?.t);
  const text = str(l?.text, 300).trim();
  if (!t || !text || !ID.test(l.id || '')) return null;
  return {
    id: l.id,
    t,
    due: time(l.due) || t,
    no: Number.isInteger(l.no) && l.no > 0 && l.no < 1000 ? l.no : 1,
    text,
    kind: ['ai', 'later', 'let'].includes(l.kind) ? l.kind : 'later',
    memo: str(l.memo, 400),
    step: str(l.step, 80),
  };
}

/**
 * 書き出した宿帳を読む。
 * @returns {{ seeds: object[], works: object[], locker: object[] } | null} 「ゆ」の宿帳でなければ null
 */
export function readBackup(text) {
  try {
    const d = JSON.parse(text);
    if (!d || typeof d !== 'object' || d.v !== 1 || !Array.isArray(d.seeds) || !Array.isArray(d.works)) return null;
    return {
      seeds: list(d.seeds).map(seed).filter(Boolean),
      works: list(d.works).map(work).filter(Boolean),
      locker: list(d.locker).map(locker).filter(Boolean),
    };
  } catch {
    return null;
  }
}

/** いまあるものを消さずに、足りないものだけを足す（同じ id は、いまあるほうを残す）。 */
export function mergeById(now, add) {
  const have = new Set(now.map((x) => x.id));
  return [...now, ...add.filter((x) => !have.has(x.id) && have.add(x.id))].sort((a, b) => a.t - b.t);
}
