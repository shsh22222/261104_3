// お囃子。鉦・太鼓・三味線・笛を、その場で合成する（音源ファイルなし）。旋律は自作。
const BPM = 116;
const SPB = 60 / BPM;
let ac = null;
let master, music, air, noiseBuf;
let on = false;
let timer = 0;
let step = 0; // 半拍ごと
let nextAt = 0;
let t0 = 0;
let playing = false;
let mode = 'full'; // full | toss
const wall0 = typeof performance === 'undefined' ? 0 : performance.now();

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// 民謡音階（ラドレミソ）。0 は休み。半拍×32
const FLUTE = [
  [81, 0, 81, 79, 76, 0, 79, 0, 81, 84, 81, 79, 76, 0, 0, 0, 74, 76, 79, 76, 74, 0, 72, 0, 74, 76, 74, 72, 69, 0, 0, 0],
  [84, 0, 84, 81, 79, 0, 81, 0, 79, 76, 74, 76, 79, 0, 0, 0, 81, 79, 76, 74, 76, 0, 74, 0, 72, 74, 76, 72, 69, 0, 0, 0],
];
const SHAMI = [57, 0, 64, 60, 57, 0, 64, 62, 57, 0, 64, 60, 62, 60, 57, 55];

function ensure() {
  if (ac) return ac;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  const comp = ac.createDynamicsCompressor();
  comp.connect(ac.destination);
  master = ac.createGain();
  master.gain.value = 0.7;
  master.connect(comp);
  air = ac.createBiquadFilter(); // 高く上がるほど、お囃子が遠くなる
  air.type = 'lowpass';
  air.frequency.value = 18000;
  air.connect(master);
  music = ac.createGain();
  music.gain.value = 0.5;
  music.connect(air);
  const len = ac.sampleRate;
  noiseBuf = ac.createBuffer(1, len, len);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}

function env(at, peak, dur, dest, attack = 0.004) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  g.connect(dest);
  return g;
}
function osc(type, f, at, dur, dest) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  o.connect(dest);
  o.start(at);
  o.stop(at + dur + 0.05);
  return o;
}
function noise(at, dur, type, f, q, peak, dest, attack) {
  const n = ac.createBufferSource();
  n.buffer = noiseBuf;
  n.loop = true;
  const b = ac.createBiquadFilter();
  b.type = type;
  b.frequency.setValueAtTime(f, at);
  b.Q.value = q;
  n.connect(b);
  b.connect(env(at, peak, dur, dest, attack));
  n.start(at, Math.random() * 0.5);
  n.stop(at + dur + 0.05);
  return b;
}

const drum = (at, v = 1, dest = music) => {
  const o = osc('sine', 150, at, 0.3, env(at, 0.95 * v, 0.3, dest));
  o.frequency.exponentialRampToValueAtTime(52, at + 0.16);
  noise(at, 0.04, 'lowpass', 900, 0.5, 0.35 * v, dest);
};
const shime = (at, v = 1) => {
  const o = osc('triangle', 420, at, 0.09, env(at, 0.3 * v, 0.09, music));
  o.frequency.exponentialRampToValueAtTime(250, at + 0.06);
  noise(at, 0.05, 'bandpass', 1900, 1, 0.22 * v, music);
};
const kane = (at, open, v = 1) => {
  const dur = open ? 0.3 : 0.07;
  const g = env(at, (open ? 0.055 : 0.04) * v, dur, music, 0.001);
  for (const f of [2093, 3271, 4405, 5920]) osc('square', f, at, dur, g);
};
const shami = (at, m, v = 1) => {
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(5200, at);
  f.frequency.exponentialRampToValueAtTime(700, at + 0.2);
  f.connect(env(at, 0.17 * v, 0.28, music, 0.002));
  osc('sawtooth', hz(m), at, 0.3, f);
  noise(at, 0.02, 'highpass', 2500, 0.7, 0.12 * v, music, 0.001);
};
const flute = (at, m, dur, v = 1) => {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(0.13 * v, at + 0.035);
  g.gain.setValueAtTime(0.12 * v, at + dur * 0.75);
  g.gain.linearRampToValueAtTime(0.0001, at + dur);
  g.connect(music);
  const o = osc('triangle', hz(m) * 0.985, at, dur, g);
  o.frequency.linearRampToValueAtTime(hz(m), at + 0.05);
  const lfo = ac.createOscillator();
  const lg = ac.createGain();
  lfo.frequency.value = 6;
  lg.gain.value = hz(m) * 0.008;
  lfo.connect(lg);
  lg.connect(o.frequency);
  lfo.start(at + 0.08);
  lfo.stop(at + dur + 0.05);
  noise(at, dur, 'bandpass', hz(m) * 2, 6, 0.02 * v, music, 0.03);
};

function schedule() {
  if (!playing || !ac) return;
  while (nextAt < ac.currentTime + 0.16) {
    const i = step;
    const half = i % 2; // 裏拍は跳ねる
    const at = nextAt + (half ? SPB * 0.12 : 0);
    const bar = Math.floor(i / 4);
    kane(at, !half, i % 4 === 0 ? 1.2 : 0.9);
    if (i % 4 === 0) drum(at, 1);
    if (i % 4 === 3) drum(at, 0.5);
    if (i % 4 === 2) shime(at, 1);
    if (half) shime(at, 0.5);
    const sh = SHAMI[i % SHAMI.length];
    if (sh) shami(at, sh, mode === 'toss' ? 1.1 : 0.9);
    // 笛は八小節吹いて、八小節休む
    if (mode === 'full' && bar % 16 < 8 && bar >= 2) {
      const line = FLUTE[Math.floor(bar / 16) % 2];
      const k = (i - 8 + 64) % 32;
      const m = line[k];
      if (m) flute(at, m, SPB * (line[(k + 1) % 32] ? 0.46 : 0.9));
    }
    step += 1;
    nextAt += SPB / 2;
  }
}

export function setOn(v) {
  on = v;
  if (!v) return stop();
  const c = ensure();
  c?.resume?.();
}
export const isOn = () => on;

export function play(m = 'full') {
  mode = m;
  if (!on || !ensure()) return;
  ac.resume?.();
  if (playing) return;
  playing = true;
  step = 0;
  nextAt = t0 = ac.currentTime + 0.06;
  music.gain.cancelScheduledValues(ac.currentTime);
  music.gain.setValueAtTime(0.5, ac.currentTime);
  clearInterval(timer);
  timer = setInterval(schedule, 40);
  schedule();
}

export function stop() {
  playing = false;
  clearInterval(timer);
  if (ac) music.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08);
  try {
    globalThis.speechSynthesis?.cancel();
  } catch {
    /* 声の出ない端末 */
  }
}

// 画面の揺れを、お囃子の拍に合わせる
export function beat() {
  if (playing && ac?.state === 'running') return Math.max(0, (ac.currentTime - t0) / SPB);
  return (performance.now() - wall0) / 1000 / SPB;
}

// 0=地上、1=宇宙の果て
export function altitude(k) {
  if (!ac) return;
  const f = 18000 * (1 - k) ** 3 + 260;
  air.frequency.setTargetAtTime(Math.max(260, f), ac.currentTime, 0.06);
}

// 観衆の声。母音の響きをまねた、がやがや
function crowd(at, dur, pitch, v, up = 1.06) {
  for (let i = 0; i < 7; i++) {
    const f0 = pitch * (0.8 + Math.random() * 0.7);
    const g = env(at + Math.random() * 0.05, 0.05 * v, dur * (0.8 + Math.random() * 0.3), master, 0.05);
    for (const [ff, q, k] of [[780, 7, 1], [1250, 9, 0.6]]) {
      const b = ac.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = ff * (0.92 + Math.random() * 0.16);
      b.Q.value = q;
      const gg = ac.createGain();
      gg.gain.value = k * 4;
      b.connect(gg);
      gg.connect(g);
      const o = osc('sawtooth', f0, at, dur + 0.1, b);
      o.frequency.linearRampToValueAtTime(f0 * up, at + dur);
    }
  }
  noise(at, dur, 'bandpass', 1300, 0.8, 0.05 * v, master, 0.06);
}
const wood = (at, v = 1) => {
  osc('sine', 1900, at, 0.09, env(at, 0.5 * v, 0.09, master, 0.001));
  osc('triangle', 2750, at, 0.05, env(at, 0.2 * v, 0.05, master, 0.001));
};
const bell = (at, m, v = 1) => {
  osc('sine', hz(m), at, 0.5, env(at, 0.28 * v, 0.5, master));
  osc('sine', hz(m) * 4, at, 0.12, env(at, 0.09 * v, 0.12, master));
};

const FX = {
  flash: (t) => [76, 81, 76, 81, 88].forEach((m, i) => bell(t + i * 0.11, m, 1)), // 速報の合図（自作）
  pop: (t) => {
    const o = osc('sine', 340, t, 0.12, env(t, 0.4, 0.12, master));
    o.frequency.exponentialRampToValueAtTime(900, t + 0.09);
  },
  tap: (t) => {
    const f = 500 + Math.random() * 500;
    const o = osc('triangle', f, t, 0.1, env(t, 0.22, 0.1, master));
    o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.08);
  },
  boing: (t) => {
    const o = osc('triangle', 180, t, 0.4, env(t, 0.35, 0.4, master));
    for (let i = 0; i < 6; i++) o.frequency.linearRampToValueAtTime(i % 2 ? 200 : 420 - i * 30, t + 0.05 + i * 0.055);
  },
  throw: (t) => {
    crowd(t, 0.32, 190, 1);
    drum(t, 1.2, master);
    noise(t, 0.9, 'bandpass', 500, 1.2, 0.18, master, 0.1).frequency.exponentialRampToValueAtTime(3400, t + 0.8);
  },
  perfect: (t) => {
    crowd(t, 0.42, 230, 1.5);
    drum(t, 1.5, master);
    wood(t);
    [81, 88, 93].forEach((m, i) => bell(t + 0.03 + i * 0.05, m, 0.7));
    noise(t, 1.1, 'bandpass', 600, 1.2, 0.24, master, 0.1).frequency.exponentialRampToValueAtTime(5200, t + 1);
  },
  cheer: (t) => {
    for (let i = 0; i < 4; i++) crowd(t + i * 0.22, 1, 170 + i * 35, 0.9, 1.2);
    noise(t, 2, 'bandpass', 2400, 0.6, 0.09, master, 0.25);
  },
  land: (t) => {
    drum(t, 1.6, master);
    crowd(t, 0.9, 180, 1.4, 0.8);
  },
  paper: (t) => {
    noise(t, 0.35, 'highpass', 1800, 0.6, 0.22, master, 0.1);
    noise(t + 0.34, 0.12, 'lowpass', 1100, 0.6, 0.9, master);
    wood(t + 0.36, 1);
    wood(t + 0.62, 0.8);
  },
};

export function fx(name) {
  if (!on || !ensure()) return;
  try {
    FX[name]?.(ac.currentTime + 0.01);
  } catch {
    /* 音が出なくても、祭りは続く */
  }
}

// 端末の読み上げに、へんな高さで叫んでもらう
export function shout(text, pitch = 0.6 + Math.random() * 1.4) {
  if (!on) return;
  try {
    const s = globalThis.speechSynthesis;
    if (!s) return;
    const voice = s.getVoices().find((v) => v.lang?.startsWith('ja'));
    if (!voice) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = 'ja-JP';
    u.rate = 1.25;
    u.pitch = pitch;
    u.volume = 0.9;
    s.speak(u);
  } catch {
    /* 声が出なくても、祭りは続く */
  }
}

// 画面を離れたら黙る（電車の中で鳴りつづけないように）
export function sleep() {
  ac?.suspend?.();
  try {
    globalThis.speechSynthesis?.cancel();
  } catch {
    /* 同上 */
  }
}
export function wakeUp() {
  if (!on || !ac) return;
  ac.resume?.();
  if (playing) nextAt = Math.max(nextAt, ac.currentTime + 0.05);
}
