// 湯の花を、小さな旋律にする。AIがなくても、文字と色と手ざわりから、その場で一曲（オルゴールのように）。
// AIが仕立てた曲も、同じ楽譜の形（スコア）に整えてから鳴らす。音は度数で持つので、必ず音階の中に収まる。

import { hash32 } from './sky.js';

/** 音階（ルートからの半音）。日本の音階を中心に。 */
export const SCALES = {
  yo: { label: '陽音階', steps: [0, 2, 5, 7, 9] },
  in: { label: '都節音階', steps: [0, 1, 5, 7, 8] },
  ryukyu: { label: '琉球音階', steps: [0, 4, 5, 7, 11] },
  major: { label: '長調の五音', steps: [0, 2, 4, 7, 9] },
  minor: { label: '短調の五音', steps: [0, 3, 5, 7, 10] },
};

export const INSTRUMENTS = {
  koto: { label: '琴', gm: 107 },
  musicbox: { label: 'オルゴール', gm: 10 },
  marimba: { label: 'マリンバ', gm: 12 },
  piano: { label: 'ピアノ', gm: 0 },
  flute: { label: '笛', gm: 73 },
};

export const BEATS = [0.5, 1, 1.5, 2, 3, 4];

/** 手ざわり → 楽器と速さ。 */
export const TEXTURE_SOUND = {
  ふわふわ: { instrument: 'flute', tempo: 66 },
  きらきら: { instrument: 'musicbox', tempo: 92 },
  ひんやり: { instrument: 'koto', tempo: 60 },
  あたたか: { instrument: 'marimba', tempo: 80 },
  ざらざら: { instrument: 'koto', tempo: 100 },
  しっとり: { instrument: 'piano', tempo: 64 },
  ゆらゆら: { instrument: 'flute', tempo: 76 },
  ぽかぽか: { instrument: 'marimba', tempo: 88 },
};

/** 決まった種から、決まった乱数列（mulberry32）。 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** #rrggbb → { h: 0-360, s: 0-1, l: 0-1 } */
export function hsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return { h: 0, s: 0, l: 0.5 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l };
}

/** 色 → 音階。暖色は陽、黄や黄緑は琉球、寒色は都節、桃色は長調、暗い色は短調。 */
export function scaleForColor(hex) {
  const { h, s, l } = hsl(hex);
  if (l < 0.22 || s < 0.12) return 'minor';
  if (h >= 300 || h < 15) return 'major';
  if (h < 45) return 'yo';
  if (h < 95) return 'ryukyu';
  if (h < 160) return 'yo';
  return 'in';
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** 度数（0 = ルート。5 で1オクターブ上）→ MIDI ノート番号。 */
export function degreeToMidi(scale, root, deg) {
  const steps = (SCALES[scale] || SCALES.yo).steps;
  const n = steps.length;
  const oct = Math.floor(deg / n);
  const i = ((deg % n) + n) % n;
  return root + oct * 12 + steps[i];
}

export function midiToFreq(m) {
  return 440 * 2 ** ((m - 69) / 12);
}

function nearestBeat(b) {
  let best = 1;
  for (const x of BEATS) if (Math.abs(x - b) < Math.abs(best - b)) best = x;
  return best;
}

/**
 * "度数:拍" の並び（"3:1", "-:2" は休符）を音符にする。配列でも、空白区切りの文字列でもよい。
 * @returns {{ d: number|null, b: number }[]}
 */
export function parseNotes(input, { max = 160, lo = -6, hi = 12 } = {}) {
  const tokens = (Array.isArray(input) ? input : [input])
    .flatMap((x) => String(x ?? '').split(/[\s,、]+/))
    .filter(Boolean);
  const out = [];
  for (const tok of tokens) {
    const m = /^(-?\d+|-|r|休)[:：/](\d+(?:\.\d+)?)$/i.exec(tok.trim());
    if (!m) continue;
    const rest = m[1] === '-' || /^(r|休)$/i.test(m[1]);
    const b = nearestBeat(Number(m[2]));
    out.push({ d: rest ? null : clamp(parseInt(m[1], 10), lo, hi), b });
    if (out.length >= max) break;
  }
  return out;
}

const ROOTS = [57, 60, 62, 64, 65, 67];

/**
 * どんな形で来ても、鳴らせるスコアに整える。AIの返答もここを通す。
 * @returns {{ title: string, mood: string, tempo: number, root: number, scale: string, instrument: string, melody: {d:number|null,b:number}[], chords: {d:number|null,b:number}[], lyrics: string[], stylePrompt: string }|null}
 */
export function normalizeScore(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const melody = Array.isArray(raw.melody) && raw.melody.length && typeof raw.melody[0] === 'object' ? raw.melody.map((n) => ({ d: n.d == null ? null : clamp(Math.round(Number(n.d)) || 0, -6, 12), b: nearestBeat(Number(n.b) || 1) })) : parseNotes(raw.melody);
  if (melody.filter((n) => n.d != null).length < 3) return null;
  const chords = Array.isArray(raw.chords) && raw.chords.length && typeof raw.chords[0] === 'object' ? raw.chords.map((n) => ({ d: n.d == null ? null : clamp(Math.round(Number(n.d)) || 0, -5, 7), b: nearestBeat(Number(n.b) || 4) })) : parseNotes(raw.chords || [], { max: 64, lo: -5, hi: 7 });
  const scale = SCALES[raw.scale] ? raw.scale : 'yo';
  const instrument = INSTRUMENTS[raw.instrument] ? raw.instrument : 'koto';
  const lyrics = (Array.isArray(raw.lyrics) ? raw.lyrics : String(raw.lyrics || '').split('\n')).map((l) => String(l).trim()).filter(Boolean).slice(0, 40);
  const root = Number.isFinite(Number(raw.root)) ? clamp(Math.round(Number(raw.root)), 48, 72) : 62;
  return {
    title: String(raw.title || '無題').slice(0, 40),
    mood: String(raw.mood || '').slice(0, 80),
    tempo: clamp(Math.round(Number(raw.tempo) || 80), 40, 160),
    root,
    scale,
    instrument,
    melody,
    chords,
    lyrics,
    stylePrompt: String(raw.style_prompt || raw.stylePrompt || '').slice(0, 400),
  };
}

/**
 * スコアを、時刻つきの音の並びにする（単位は拍）。和音は度数を一つおきに三つ重ねる。
 * @returns {{ events: { t: number, dur: number, midi: number, part: 'melody'|'chord', i: number }[], beats: number }}
 */
export function scoreEvents(score) {
  const events = [];
  let t = 0;
  score.melody.forEach((n, i) => {
    if (n.d != null) events.push({ t, dur: n.b, midi: degreeToMidi(score.scale, score.root, n.d), part: 'melody', i });
    t += n.b;
  });
  const melodyBeats = t;
  let c = 0;
  if (score.chords.length) {
    while (c < melodyBeats) {
      for (const ch of score.chords) {
        if (c >= melodyBeats) break;
        const dur = Math.min(ch.b, melodyBeats - c);
        if (ch.d != null) {
          for (const k of [0, 2, 4]) events.push({ t: c, dur, midi: degreeToMidi(score.scale, score.root - 12, ch.d + k), part: 'chord', i: -1 });
        }
        c += ch.b;
      }
    }
  }
  events.sort((a, b) => a.t - b.t || (a.part === 'melody' ? -1 : 1));
  return { events, beats: melodyBeats };
}

export function scoreSeconds(score) {
  return (scoreEvents(score).beats * 60) / score.tempo;
}

const MOTIFS = [
  [1, 1, 2],
  [0.5, 0.5, 1, 2],
  [1.5, 0.5, 2],
  [1, 1, 1, 1],
  [2, 1, 1],
  [0.5, 0.5, 0.5, 0.5, 2],
];

/** 旋律の題: 湯の花の最初のひと区切り（長ければ、そっと切る）。 */
export function tuneTitle(text) {
  const chars = [...String(text).trim()];
  const cut = chars.findIndex((c, i) => i >= 4 && /[、。,.!?！？ 　]/.test(c));
  if (cut > 0 && cut <= 16) return chars.slice(0, cut).join('');
  return chars.length > 14 ? chars.slice(0, 13).join('') + '…' : chars.join('');
}

/**
 * 湯の花ひとつから、決まった小さな旋律をつくる（同じ湯の花は、いつも同じ歌）。
 * @param {{ id?: string, text: string, color?: string, tex?: string[] }} seed
 */
export function seedTune(seed) {
  const text = String(seed.text || '').trim() || '湯';
  const h = hash32(text + '|' + (seed.color || ''));
  const rand = rng(h);
  const scale = scaleForColor(seed.color || '#7aa6a1');
  const sound = TEXTURE_SOUND[(seed.tex || [])[0]] || { instrument: ['koto', 'musicbox', 'marimba', 'piano'][h % 4], tempo: 72 + (h % 4) * 6 };
  const root = ROOTS[(h >>> 3) % ROOTS.length];
  const chars = [...text].slice(0, 28);
  const melody = [];
  let deg = 2 + (h % 3);
  let motif = MOTIFS[(h >>> 5) % MOTIFS.length];
  let mi = 0;
  chars.forEach((ch, i) => {
    const code = ch.codePointAt(0) || 0;
    const step = ((code + i) % 5) - 2; // -2..2
    deg = clamp(deg + step + (rand() < 0.15 ? (rand() < 0.5 ? -3 : 3) : 0), -2, 9);
    if (mi >= motif.length) {
      motif = MOTIFS[Math.floor(rand() * MOTIFS.length)];
      mi = 0;
    }
    melody.push({ d: deg, b: motif[mi++] });
    if (/[、。,.!?！？ 　]/.test(ch) && melody.length > 2) melody.push({ d: null, b: 1 });
  });
  while (melody.length < 8) {
    deg = clamp(deg + Math.round(rand() * 4 - 2), -2, 9);
    melody.push({ d: deg, b: 1 });
  }
  // 終わりはルートに帰って、長く伸ばす
  melody.push({ d: rand() < 0.5 ? 0 : 5, b: 4 });
  const prog = [
    [0, 3, 4, 0],
    [0, 2, 3, 0],
    [0, 4, 3, 0],
    [3, 4, 0, 0],
  ][(h >>> 7) % 4];
  return normalizeScore({
    title: tuneTitle(text),
    mood: `${SCALES[scale].label}・${INSTRUMENTS[sound.instrument].label}`,
    tempo: sound.tempo,
    root,
    scale,
    instrument: sound.instrument,
    melody,
    chords: prog.map((d) => ({ d, b: 4 })),
    lyrics: [],
  });
}

/** 楽譜を、度数:拍 の文字列に戻す（頼み書きや書き出し用）。 */
export function notesToText(notes) {
  return notes.map((n) => `${n.d == null ? '-' : n.d}:${n.b}`).join(' ');
}
