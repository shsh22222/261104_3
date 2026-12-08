// 湯上がり処の小さな楽団。音源ファイルは使わず、その場で合成する。
// 残響は「湯殿の響き」── 風呂場で歌うと上手く聞こえる、あの響き。
// 沈黙の原則: 音楽は、利用者が自分で「鳴らす」を押したときだけ鳴る。

import { getCtx, unlockAudio } from './audio.js';
import { settings } from './store.js';
import { scoreEvents, midiToFreq } from './lib/compose.js';

let impulse = null;

function bathhouseImpulse(c) {
  if (impulse && impulse.sampleRate === c.sampleRate) return impulse;
  const sec = 2.4;
  const len = Math.floor(c.sampleRate * sec);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // タイルの壁の早い反射 + 長い減衰
      const early = i < c.sampleRate * 0.06 && i % 431 < 3 ? 0.5 : 0;
      d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) + early * (1 - t)) * 0.6;
    }
  }
  impulse = buf;
  return buf;
}

function env(g, t0, peak, attack, hold, release) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  if (hold > 0) g.gain.setValueAtTime(peak, t0 + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
  return t0 + attack + hold + release;
}

function osc(c, type, freq, t0, end, dest, detune = 0) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  o.connect(dest);
  o.start(t0);
  o.stop(end + 0.05);
  return o;
}

/** 楽器の一音。 */
function note(c, out, inst, freq, t0, dur, vel = 1) {
  const g = c.createGain();
  g.connect(out);
  let end;
  switch (inst) {
    case 'musicbox': {
      end = env(g, t0, 0.22 * vel, 0.003, 0, 1.6);
      osc(c, 'sine', freq * 2, t0, end, g);
      const g2 = c.createGain();
      g2.gain.value = 0.25;
      g2.connect(g);
      osc(c, 'sine', freq * 2 * 2.76, t0, t0 + 0.4, g2);
      break;
    }
    case 'marimba': {
      end = env(g, t0, 0.3 * vel, 0.004, 0, 0.75);
      osc(c, 'sine', freq, t0, end, g);
      const g2 = c.createGain();
      env(g2, t0, 0.12, 0.002, 0, 0.12);
      g2.connect(out);
      osc(c, 'sine', freq * 4, t0, t0 + 0.2, g2);
      break;
    }
    case 'piano': {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = Math.min(5000, freq * 6);
      f.connect(g);
      end = env(g, t0, 0.2 * vel, 0.006, Math.min(dur, 0.2), Math.min(3, 0.9 + dur * 0.6));
      osc(c, 'triangle', freq, t0, end, f);
      const g2 = c.createGain();
      g2.gain.value = 0.3;
      g2.connect(f);
      osc(c, 'sine', freq * 2, t0, end, g2);
      break;
    }
    case 'flute': {
      end = env(g, t0, 0.16 * vel, 0.07, Math.max(0.05, dur - 0.12), 0.18);
      const o = osc(c, 'sine', freq, t0, end, g);
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = 5.2;
      depth.gain.value = freq * 0.004;
      lfo.connect(depth).connect(o.frequency);
      lfo.start(t0 + 0.15);
      lfo.stop(end + 0.05);
      const g3 = c.createGain();
      g3.gain.value = 0.12;
      g3.connect(g);
      osc(c, 'triangle', freq * 2, t0, end, g3);
      break;
    }
    case 'koto':
    default: {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 1.2;
      f.frequency.setValueAtTime(Math.min(8000, freq * 9), t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(200, freq * 1.4), t0 + 0.5);
      f.connect(g);
      end = env(g, t0, 0.2 * vel, 0.003, 0, Math.min(2.4, 1.1 + dur * 0.4));
      osc(c, 'sawtooth', freq, t0, end, f);
      const g2 = c.createGain();
      g2.gain.value = 0.2;
      g2.connect(g);
      osc(c, 'sine', freq * 2, t0, end, g2);
    }
  }
  return end;
}

/** 和音の柔らかい下地。 */
function pad(c, out, freq, t0, dur) {
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1100;
  const g = c.createGain();
  f.connect(g).connect(out);
  const end = env(g, t0, 0.045, Math.min(0.6, dur * 0.3), Math.max(0.05, dur - 0.6), 0.9);
  osc(c, 'triangle', freq, t0, end, f, -5);
  osc(c, 'triangle', freq, t0, end, f, 5);
}

/**
 * スコアを鳴らす。
 * @param {ReturnType<import('./lib/compose.js').normalizeScore>} score
 * @param {{ onNote?: (i:number)=>void, onEnd?: ()=>void, instrument?: string, tempoScale?: number }} [opts]
 * @returns {() => void} 止める
 */
export function playScore(score, { onNote, onEnd, instrument, tempoScale = 1 } = {}) {
  unlockAudio();
  const c = getCtx();
  if (!c || !score) {
    onEnd?.();
    return () => {};
  }
  if (c.state === 'suspended') c.resume().catch(() => {});
  const spb = 60 / (score.tempo * tempoScale);
  const inst = instrument || score.instrument;
  const { events, beats } = scoreEvents(score);

  const master = c.createGain();
  master.gain.value = Math.max(0, Math.min(1, settings().volume ?? 0.7)) * 0.9;
  master.connect(c.destination);
  const dry = c.createGain();
  dry.gain.value = 0.78;
  dry.connect(master);
  let wet = null;
  try {
    const verb = c.createConvolver();
    verb.buffer = bathhouseImpulse(c);
    wet = c.createGain();
    wet.gain.value = 0.32;
    wet.connect(verb).connect(master);
  } catch {
    wet = null;
  }
  const bus = c.createGain();
  bus.connect(dry);
  if (wet) bus.connect(wet);

  const lead = 0.12;
  const t0 = c.currentTime + lead;
  const timers = [];
  for (const e of events) {
    const at = t0 + e.t * spb;
    const dur = e.dur * spb;
    if (e.part === 'melody') {
      note(c, bus, inst, midiToFreq(e.midi), at, dur, 1);
      if (onNote) timers.push(setTimeout(() => onNote(e.i), (lead + e.t * spb) * 1000));
    } else {
      pad(c, bus, midiToFreq(e.midi), at, dur);
    }
  }
  let stopped = false;
  const endMs = (lead + beats * spb + 2.2) * 1000;
  timers.push(
    setTimeout(() => {
      if (!stopped) {
        stopped = true;
        cleanup();
        onEnd?.();
      }
    }, endMs),
  );

  function cleanup() {
    timers.forEach(clearTimeout);
    try {
      master.gain.cancelScheduledValues(c.currentTime);
      master.gain.setTargetAtTime(0.0001, c.currentTime, 0.06);
    } catch {
      /* noop */
    }
    setTimeout(() => {
      try {
        master.disconnect();
      } catch {
        /* noop */
      }
    }, 400);
  }

  return () => {
    if (stopped) return;
    stopped = true;
    cleanup();
    onEnd?.();
  };
}
