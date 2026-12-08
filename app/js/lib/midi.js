// スコアを標準MIDIファイル（SMF format 1）にする。音楽ソフトに持っていけるように。

import { scoreEvents, INSTRUMENTS } from './compose.js';

const PPQ = 480;

/** 可変長数値。 */
export function vlq(n) {
  let v = Math.max(0, Math.floor(n));
  const bytes = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function u32(n) {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
}

function textBytes(s) {
  return [...new TextEncoder().encode(String(s))];
}

function chunk(type, body) {
  return [...textBytes(type), ...u32(body.length), ...body];
}

/** [{tick, bytes}] を、差分時間つきのトラックにする。 */
function track(events) {
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body = [];
  let last = 0;
  for (const e of events) {
    body.push(...vlq(e.tick - last), ...e.bytes);
    last = e.tick;
  }
  body.push(0, 0xff, 0x2f, 0x00);
  return chunk('MTrk', body);
}

function noteTrack(list, channel, program, name, velocity) {
  const ev = [];
  const meta = textBytes(name);
  ev.push({ tick: 0, order: 0, bytes: [0xff, 0x03, ...vlq(meta.length), ...meta] });
  ev.push({ tick: 0, order: 1, bytes: [0xc0 | channel, program & 0x7f] });
  for (const n of list) {
    const on = Math.round(n.t * PPQ);
    const off = Math.round((n.t + n.dur) * PPQ) - 1;
    ev.push({ tick: on, order: 3, bytes: [0x90 | channel, n.midi & 0x7f, velocity] });
    ev.push({ tick: Math.max(on + 1, off), order: 2, bytes: [0x80 | channel, n.midi & 0x7f, 0] });
  }
  return track(ev);
}

/**
 * @param {ReturnType<import('./compose.js').normalizeScore>} score
 * @returns {Uint8Array}
 */
export function scoreToMidi(score) {
  const { events } = scoreEvents(score);
  const usPerBeat = Math.round(60000000 / score.tempo);
  const title = textBytes(score.title || 'ゆ');
  const conductor = track([
    { tick: 0, order: 0, bytes: [0xff, 0x03, ...vlq(title.length), ...title] },
    { tick: 0, order: 1, bytes: [0xff, 0x51, 0x03, (usPerBeat >> 16) & 255, (usPerBeat >> 8) & 255, usPerBeat & 255] },
    { tick: 0, order: 2, bytes: [0xff, 0x58, 0x04, 4, 2, 24, 8] },
  ]);
  const melody = noteTrack(
    events.filter((e) => e.part === 'melody'),
    0,
    (INSTRUMENTS[score.instrument] || INSTRUMENTS.koto).gm,
    'melody',
    92,
  );
  const chords = noteTrack(
    events.filter((e) => e.part === 'chord'),
    1,
    89,
    'chords',
    52,
  );
  const header = chunk('MThd', [0, 1, 0, 3, (PPQ >> 8) & 255, PPQ & 255]);
  return new Uint8Array([...header, ...conductor, ...melody, ...chords]);
}
