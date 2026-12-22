// 音と声と振動。鐘は音源ファイルを使わず、倍音を合成してつくる。
// 鐘の本体は、音が消えたあとの静けさ。だから減衰を長く、音量は控えめに。

import { settings } from './store.js';

let ctx = null;

export function getCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** iOS などは、ユーザー操作の中で一度鳴らしておかないと音が出ない。 */
export function unlockAudio() {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  try {
    const b = c.createBuffer(1, 1, 22050);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(c.destination);
    s.start(0);
  } catch {
    /* noop */
  }
}

// シンギングボウルに近い、非整数倍の倍音。わずかにずらした対でうなりをつくる。
const BOWL = [
  { r: 1, a: 1, d: 9 },
  { r: 1.0042, a: 0.55, d: 8.5 },
  { r: 2.71, a: 0.42, d: 6.5 },
  { r: 2.716, a: 0.22, d: 6 },
  { r: 5.15, a: 0.16, d: 4 },
  { r: 8.43, a: 0.07, d: 2.4 },
  { r: 12.3, a: 0.035, d: 1.4 },
];

const KINDS = {
  bowl: { f0: 196, gain: 0.22, partials: BOWL, decay: 1 },
  soft: { f0: 392, gain: 0.1, partials: BOWL.slice(0, 4), decay: 0.45 },
  deep: { f0: 130.8, gain: 0.26, partials: BOWL, decay: 1.25 },
};

/** 鐘を鳴らす。kind: bowl | soft | deep */
export function bell(kind = 'bowl') {
  const s = settings();
  if (!s.bell) return;
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  const k = KINDS[kind] || KINDS.bowl;
  const now = c.currentTime + 0.02;
  const master = c.createGain();
  master.gain.value = Math.max(0, Math.min(1, s.volume)) * k.gain;
  master.connect(c.destination);

  for (const p of k.partials) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = k.f0 * p.r;
    const g = c.createGain();
    const dur = p.d * k.decay;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(p.a, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(master);
    o.start(now);
    o.stop(now + dur + 0.05);
  }

  // 打つ瞬間の、ごく短いかすれ。
  try {
    const len = Math.floor(c.sampleRate * 0.03);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const n = c.createBufferSource();
    n.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = k.f0 * 6;
    bp.Q.value = 2;
    const ng = c.createGain();
    ng.gain.value = 0.08;
    n.connect(bp).connect(ng).connect(master);
    n.start(now);
  } catch {
    /* noop */
  }
}

// ---- 湯の音 ----
// 指を置いて浸かっているあいだだけ、小さく鳴る。源泉がかけ流される音と、ときどきの雫。

let noiseBuf = null;
function noise(c) {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const n = c.sampleRate * 4;
  noiseBuf = c.createBuffer(1, n, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < n; i++) {
    b = b * 0.96 + (Math.random() * 2 - 1) * 0.28;
    d[i] = b;
  }
  // つなぎ目を、なめらかに
  const f = Math.floor(c.sampleRate * 0.2);
  for (let i = 0; i < f; i++) d[i] = (d[i] * i + d[n - f + i] * (f - i)) / f;
  return noiseBuf;
}

/** 湯の音を鳴らしはじめる。返り値を呼ぶと、ゆっくり止む。 */
export function bathSound() {
  const s = settings();
  const c = s.yuOto ? getCtx() : null;
  if (!c) return () => {};
  if (c.state === 'suspended') c.resume().catch(() => {});
  let stopped = false;
  let timer = null;
  const now = c.currentTime;
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, now);
  out.gain.exponentialRampToValueAtTime(Math.max(0.0002, s.volume * 0.17), now + 3);
  out.connect(c.destination);
  const nodes = [];
  // 低くゆれる湯の面と、湯口から落ちる細い流れ
  for (const [type, freq, q, gain, rate, lfo, depth] of [
    ['lowpass', 420, 0.4, 0.3, 0.7, 0.11, 0.1],
    ['bandpass', 1250, 0.7, 0.13, 1, 0.23, 0.045],
  ]) {
    const src = c.createBufferSource();
    src.buffer = noise(c);
    src.loop = true;
    src.loopEnd = src.buffer.duration - 0.2;
    src.playbackRate.value = rate;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = gain;
    const o = c.createOscillator();
    o.frequency.value = lfo;
    const d = c.createGain();
    d.gain.value = depth;
    o.connect(d).connect(g.gain);
    src.connect(f).connect(g).connect(out);
    src.start(now);
    o.start(now);
    nodes.push(src, o);
  }
  const drip = () => {
    if (stopped) return;
    const t = c.currentTime + 0.02;
    const f0 = 620 + Math.random() * 520;
    for (const [dt, a] of [
      [0, 0.2],
      [0.19, 0.07],
      [0.41, 0.028],
    ]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(f0, t + dt);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.7, t + dt + 0.07);
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(a, t + dt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.17);
      o.connect(g).connect(out);
      o.start(t + dt);
      o.stop(t + dt + 0.2);
    }
    timer = setTimeout(drip, 3500 + Math.random() * 6500);
  };
  timer = setTimeout(drip, 3800);
  return () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    try {
      const t = c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0.0001, t, 0.6);
      nodes.forEach((n) => n.stop(t + 3.5));
      setTimeout(() => out.disconnect(), 4000);
    } catch {
      /* noop */
    }
  };
}

// ---- 声（端末の読み上げ）----

let jaVoice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  jaVoice = voices.find((v) => /^ja/i.test(v.lang)) || null;
  return jaVoice;
}
if ('speechSynthesis' in window) {
  pickVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export const canSpeak = () => 'speechSynthesis' in window;

export function speak(text) {
  if (!text || !canSpeak()) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = settings().voiceRate || 0.9;
    u.pitch = 0.95;
    u.volume = 0.9;
    if (jaVoice || pickVoice()) u.voice = jaVoice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* noop */
  }
}

export function stopSpeech() {
  try {
    if (canSpeak()) window.speechSynthesis.cancel();
  } catch {
    /* noop */
  }
}

// ---- 振動（Android など対応端末のみ）----

export function haptic(pattern = 12) {
  if (!settings().haptics) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* noop */
  }
}

// ---- 画面を点けたままにする ----

export async function keepAwake() {
  let lock = null;
  let released = false;
  const request = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        lock = await navigator.wakeLock.request('screen');
      }
    } catch {
      lock = null;
    }
  };
  const onVis = () => {
    if (!released && document.visibilityState === 'visible') request();
  };
  await request();
  document.addEventListener('visibilitychange', onVis);
  return () => {
    released = true;
    document.removeEventListener('visibilitychange', onVis);
    lock?.release?.().catch(() => {});
  };
}
