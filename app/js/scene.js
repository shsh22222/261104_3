// 湯船の景色。山、月、軒先の提灯、湯けむり、その日の湯に浮かぶもの。写真も動画も使わず、その場で描く。
// 指を置くと、画面いっぱいの湯が肩まで満ちてくる。

import { sceneryFor, parseHex, mixHex } from './lib/scenery.js';
import { bathFor } from './lib/baths.js';
import { rng } from './lib/compose.js';

const IDLE_STOP = 90000; // しばらく触れなければ、景色も静まる（電池のため）
const rgba = (hex, a) => {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${a})`;
};

function isDark() {
  const t = document.documentElement.dataset.theme;
  if (t) return t === 'dark';
  return !window.matchMedia?.('(prefers-color-scheme: light)').matches;
}

/** 稜線。いくつかの波を重ねた、なだらかな山なみ。 */
function ridge(c, w, base, amp, seed, bottom) {
  const r = rng(seed);
  const waves = [0, 1, 2, 3].map((i) => [((i + 1) * (1.1 + r() * 0.7) * Math.PI) / w, r() * 7, amp / (i + 1.25)]);
  c.beginPath();
  c.moveTo(0, bottom);
  for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, base - waves.reduce((s, [f, p, a]) => s + (Math.sin(x * f + p) * 0.5 + 0.5) * a, 0));
  c.lineTo(w + 6, bottom);
  c.closePath();
  c.fill();
}

function drawMoon(c, x, y, r, phase, dark) {
  const glow = c.createRadialGradient(x, y, r * 0.6, x, y, r * 5);
  glow.addColorStop(0, dark ? 'rgba(240,232,205,0.30)' : 'rgba(255,252,240,0.85)');
  glow.addColorStop(1, 'rgba(240,232,205,0)');
  c.fillStyle = glow;
  c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  c.fillStyle = dark ? 'rgba(235,228,208,0.10)' : 'rgba(255,255,255,0.45)';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  // 光っている側の半円と、欠け際の楕円
  const k = Math.cos(phase * Math.PI * 2);
  const right = phase < 0.5;
  c.fillStyle = dark ? '#f3ead0' : '#fffdf4';
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !right);
  c.ellipse(x, y, Math.max(0.01, Math.abs(k) * r), r, 0, Math.PI / 2, -Math.PI / 2, right ? k > 0 : k <= 0);
  c.fill();
}

function drawRocks(c, w, y, s, side) {
  const r = rng(side === 'l' ? 41 : 97);
  const near = s.hill[2];
  const cols = [mixHex(near, s.water[1], 0.15), mixHex(near, s.dark ? '#000000' : '#5c6d74', 0.22), mixHex(near, s.dark ? '#ffffff' : '#46575f', 0.05)];
  for (let i = 0; i < 4; i++) {
    const rw = 34 + r() * 40;
    const rh = 15 + r() * 24 - i * 2;
    const x = side === 'l' ? -14 + i * 31 : w + 14 - i * 31;
    c.fillStyle = cols[i % 3];
    c.beginPath();
    c.ellipse(x, y + 5, rw, rh, (r() - 0.5) * 0.24, 0, Math.PI * 2);
    c.fill();
  }
}

function drawLantern(c, x, y, k, s) {
  if (s.lit) {
    const g = c.createRadialGradient(x, y, 4, x, y, 120 * k);
    g.addColorStop(0, s.dark ? 'rgba(255,190,104,0.40)' : 'rgba(255,196,120,0.55)');
    g.addColorStop(1, 'rgba(255,190,104,0)');
    c.fillStyle = g;
    c.fillRect(x - 120 * k, y - 120 * k, 240 * k, 240 * k);
  }
  c.strokeStyle = s.dark ? 'rgba(0,0,0,0.55)' : 'rgba(60,50,40,0.5)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(x, 0);
  c.lineTo(x, y - 24 * k);
  c.stroke();
  const body = c.createLinearGradient(x - 17 * k, 0, x + 17 * k, 0);
  const [a, b] = s.lit ? ['#c8792f', '#ffd998'] : s.dark ? ['#7c6a52', '#a8957a'] : ['#d9c8a8', '#f8efdc'];
  body.addColorStop(0, a);
  body.addColorStop(0.5, b);
  body.addColorStop(1, a);
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(x, y, 17 * k, 22 * k, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(90,50,20,0.22)';
  for (let i = -3; i <= 3; i++) {
    const dy = i * 5.4 * k;
    const hw = 17 * k * Math.sqrt(1 - (dy / (22 * k)) ** 2);
    c.beginPath();
    c.ellipse(x, y + dy, hw, 1.6 * k, 0, 0, Math.PI);
    c.stroke();
  }
  c.fillStyle = '#2a1d14';
  c.fillRect(x - 9 * k, y - 25 * k, 18 * k, 4.4 * k);
  c.fillRect(x - 9 * k, y + 20.6 * k, 18 * k, 4.4 * k);
  c.fillStyle = 'rgba(52,26,12,0.86)';
  c.font = `600 ${Math.round(19 * k)}px "Zen Old Mincho","Hiragino Mincho ProN","Noto Serif JP",serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('ゆ', x, y + 1);
}

/** 湯に浮かぶもの、空を舞うもの。 */
function drawThing(c, kind, color, x, y, r, rot) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  if (kind === 'fruit') {
    const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, mixHex(color, '#ffffff', 0.5));
    g.addColorStop(0.55, color);
    g.addColorStop(1, mixHex(color, '#5a3a10', 0.38));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5b7a3a';
    c.beginPath();
    c.ellipse(0, -r * 0.8, r * 0.2, r * 0.12, 0, 0, Math.PI * 2);
    c.fill();
  } else if (kind === 'petal') {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, -r * 0.7);
    c.bezierCurveTo(r * 0.7, -r * 0.6, r * 0.6, r * 0.5, 0, r * 0.7);
    c.bezierCurveTo(-r * 0.6, r * 0.5, -r * 0.7, -r * 0.6, 0, -r * 0.7);
    c.fill();
  } else if (kind === 'maple') {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const q = i % 2 ? r * 0.42 : r * (i === 0 ? 1.05 : 0.92);
      c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    c.fill();
  } else if (kind === 'blade' || kind === 'needle') {
    c.strokeStyle = color;
    c.lineWidth = kind === 'blade' ? 3 : 1.3;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-r * 1.8, 0);
    c.quadraticCurveTo(0, -r * 0.5, r * 1.8, 0);
    if (kind === 'needle') {
      c.moveTo(-r * 1.8, 0);
      c.quadraticCurveTo(0, r * 0.3, r * 1.6, r * 0.7);
    }
    c.stroke();
  } else {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/**
 * 景色を敷く。
 * @param {() => { rest: number, full: number }} lines 水面の高さ（px）。ふだんと、満ちたとき
 * @returns {{ setLevel: (v: number, sec?: number) => void, destroy: () => void }}
 */
export function mountScene(lines, { date = new Date(), lantern = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'scene';
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d');
  if (!c) return { setLevel() {}, destroy() {} };
  document.body.prepend(canvas);
  document.body.classList.add('has-scene');
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const back = document.createElement('canvas');
  const puff = document.createElement('canvas');
  let s;
  let W = 0;
  let H = 0;
  let D = 1;
  let line = { rest: 0, full: 0 };
  let level = 0;
  let anim = null;
  let raf = 0;
  let last = 0;
  let touched = performance.now();
  let dead = false;

  const r0 = rng(date.getDate() * 31 + date.getMonth());
  const floats = Array.from({ length: 5 }, (_, i) => ({ x: [0.07, 0.2, 0.33, 0.7, 0.92][i] + (r0() - 0.5) * 0.05, r: 0.8 + r0() * 0.5, p: r0() * 7, rot: r0() * 6 }));
  const falls = Array.from({ length: 16 }, () => ({ x: r0(), y: r0(), v: 0.6 + r0() * 0.8, p: r0() * 7, r: 0.7 + r0() * 0.7 }));
  const puffs = Array.from({ length: 8 }, (_, i) => ({ x: r0(), o: i / 8, v: 0.7 + r0() * 0.5, r: 0.8 + r0() * 0.7, d: r0() - 0.5 }));

  function build() {
    s = sceneryFor(date, bathFor(date), isDark());
    W = window.innerWidth;
    H = window.innerHeight;
    D = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * D);
    canvas.height = Math.round(H * D);
    line = lines();
    const horizon = line.rest;
    back.width = canvas.width;
    back.height = canvas.height;
    const b = back.getContext('2d');
    b.setTransform(D, 0, 0, D, 0, 0);
    const sky = b.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, s.sky[0]);
    sky.addColorStop(0.5, s.sky[1]);
    sky.addColorStop(1, s.sky[2]);
    b.fillStyle = sky;
    b.fillRect(0, 0, W, H);
    if (s.stars) {
      const r = rng(7);
      for (let i = 0; i < 70; i++) {
        b.fillStyle = `rgba(241,244,246,${(0.12 + r() * 0.5).toFixed(2)})`;
        b.beginPath();
        b.arc(r() * W, r() * horizon * 0.72, 0.4 + r() * 0.8, 0, 7);
        b.fill();
      }
    }
    const mx = W * 0.5 - Math.min(150, W * 0.33);
    if (s.moon != null) drawMoon(b, mx, Math.max(78, horizon * 0.29), 15, s.moon, s.dark);
    if (s.sun) {
      const sy = horizon * 0.72;
      const g = b.createRadialGradient(mx, sy, 6, mx, sy, horizon * 0.6);
      g.addColorStop(0, s.dark ? 'rgba(255,196,140,0.75)' : 'rgba(255,250,232,1)');
      g.addColorStop(0.12, s.dark ? 'rgba(255,176,116,0.34)' : 'rgba(255,240,208,0.75)');
      g.addColorStop(1, 'rgba(255,190,130,0)');
      b.fillStyle = g;
      b.fillRect(0, 0, W, horizon);
    }
    // 山なみ。重なりのあいだに霧が溜まる
    [
      [0.78, 0.36, 5],
      [0.9, 0.27, 11],
      [1, 0.17, 29],
    ].forEach(([y, a, seed], i) => {
      const base = horizon * y;
      const amp = horizon * a * 0.62;
      const g = b.createLinearGradient(0, base - amp, 0, base + horizon * 0.2);
      g.addColorStop(0, s.hill[i]);
      g.addColorStop(1, mixHex(s.hill[i], s.sky[2], 0.62 - i * 0.16));
      b.fillStyle = g;
      ridge(b, W, base, amp, seed, horizon + 4);
    });
    b.fillStyle = s.water[1];
    b.fillRect(0, horizon + 2, W, H);
    drawRocks(b, W, horizon, s, 'l');
    drawRocks(b, W, horizon, s, 'r');
    if (lantern) drawLantern(b, W * 0.5 + Math.min(210, W * 0.385), Math.max(112, horizon * 0.34), Math.min(1.1, Math.max(0.8, H / 800)), s);

    puff.width = puff.height = 128;
    const p = puff.getContext('2d');
    const g = p.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, s.dark ? 'rgba(214,226,230,0.20)' : 'rgba(255,255,255,0.5)');
    g.addColorStop(1, s.dark ? 'rgba(214,226,230,0)' : 'rgba(255,255,255,0)');
    p.fillStyle = g;
    p.fillRect(0, 0, 128, 128);
  }

  const wave = (x, t) => Math.sin(x * 0.021 + t * 0.7) * 2.1 + Math.sin(x * 0.047 - t * 0.95) * 1.2;

  function paint(now) {
    const t = calm ? 0 : now / 1000;
    const y = line.rest + (line.full - line.rest) * level;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(back, 0, 0);
    c.setTransform(D, 0, 0, D, 0, 0);

    if (s.fall) {
      for (const f of falls) {
        const q = s.fall === 'firefly' ? f.y : (f.y + t * 0.022 * f.v) % 1;
        const x = ((f.x + Math.sin(t * 0.3 * f.v + f.p) * 0.03 + 1) % 1) * W;
        const fy = q * y;
        if (s.fall === 'snow') {
          c.fillStyle = s.dark ? 'rgba(232,240,244,0.5)' : 'rgba(255,255,255,0.95)';
          c.beginPath();
          c.arc(x, fy, 1.5 * f.r, 0, 7);
          c.fill();
        } else if (s.fall === 'firefly') {
          const a = Math.max(0, Math.sin(t * 0.8 * f.v + f.p));
          if (f.p > 4) continue;
          const by = y * (0.55 + f.y * 0.42) + Math.sin(t * 0.4 + f.p) * 8;
          const g = c.createRadialGradient(x, by, 0, x, by, 9);
          g.addColorStop(0, `rgba(214,240,130,${(a * 0.85).toFixed(2)})`);
          g.addColorStop(1, 'rgba(214,240,130,0)');
          c.fillStyle = g;
          c.fillRect(x - 9, by - 9, 18, 18);
        } else if (f.p > 3.4) drawThing(c, s.fall, s.fall === 'petal' ? '#f0b8c6' : '#c9643a', x, fy, 4.4 * f.r, t * 0.5 * f.v + f.p);
      }
    }

    // 湯
    c.save();
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, y + wave(x, t));
    c.lineTo(W, H);
    c.closePath();
    c.clip();
    const deep = c.createLinearGradient(0, y, 0, Math.max(y + 240, line.rest + 150));
    deep.addColorStop(0, s.water[0]);
    deep.addColorStop(1, s.water[1]);
    c.globalAlpha = 0.93;
    c.fillStyle = deep;
    c.fillRect(0, y - 6, W, H - y + 6);
    c.globalAlpha = 1;
    // 映り込み（横にゆらす帯）
    const depth = Math.min(92, y * 0.6);
    for (let i = 0; i < depth; i += 4) {
      c.globalAlpha = (s.dark ? 0.42 : 0.34) * (1 - i / depth) ** 1.4;
      const sy = Math.round((y - i - 4) * D);
      if (sy < 0) break;
      const dy = Math.round((y + i) * D) / D; // 帯の継ぎ目が筋にならないよう、画素にそろえる
      c.drawImage(back, 0, sy, back.width, Math.round(4 * D), Math.sin(i * 0.33 + t * 1.3) * (1 + i * 0.07), dy, W, Math.round((y + i + 4) * D) / D - dy);
    }
    c.globalAlpha = 1;
    // 湯の中にさす光
    for (let i = 0; i < 4; i++) {
      const x = W * (0.16 + i * 0.24) + Math.sin(t * 0.17 + i * 2) * 26;
      const g = c.createRadialGradient(x, y + 40, 0, x, y + 40, 130);
      g.addColorStop(0, rgba(s.dark ? s.water[0] : '#ffffff', s.dark ? 0.34 : 0.3));
      g.addColorStop(1, rgba(s.dark ? s.water[0] : '#ffffff', 0));
      c.fillStyle = g;
      c.fillRect(x - 130, y - 6, 260, 180);
    }
    c.restore();
    // 水面のひとすじ
    c.strokeStyle = s.dark ? 'rgba(226,238,240,0.34)' : 'rgba(255,255,255,0.95)';
    c.lineWidth = 1.2;
    c.beginPath();
    for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, y + wave(x, t));
    c.stroke();

    const size = { fruit: 10, petal: 5, leaf: 8, maple: 7, blade: 9, needle: 7 }[s.float.kind];
    for (const f of floats) {
      const x = f.x * W + Math.sin(t * 0.16 + f.p) * 7;
      const round = s.float.kind === 'fruit';
      const fy = y + wave(x, t) - (round ? size * f.r * 0.3 : 0);
      drawThing(c, s.float.kind, s.float.color, x, fy, size * f.r, round ? Math.sin(t * 0.3 + f.p) * 0.25 + (f.p - 3.5) * 0.1 : Math.sin(t * 0.2 + f.p) * 0.3);
      if (round) {
        // 湯に沈んでいるところ
        c.fillStyle = rgba(s.water[0], 0.62);
        c.beginPath();
        c.ellipse(x, y + wave(x, t) + size * f.r * 0.42, size * f.r * 1.04, size * f.r * 0.42, 0, 0, 7);
        c.fill();
      }
    }

    // 湯けむり。浸かっているほど、濃く
    for (const p of puffs) {
      const q = (p.o + t * 0.034 * p.v) % 1;
      const pr = (52 + q * 96) * p.r;
      c.globalAlpha = Math.sin(q * Math.PI) * (0.62 + level * 0.38);
      c.drawImage(puff, p.x * W + p.d * q * 90 - pr, y + 14 - q * Math.min(190, y * 0.75) - pr * 0.7, pr * 2, pr * 1.5);
    }
    c.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    if (dead) return;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.ms);
      level = anim.from + (anim.to - anim.from) * (1 - (1 - k) ** 2);
      if (k >= 1) anim = null;
    }
    if (now - last >= (level > 0 || anim ? 32 : 48)) {
      last = now;
      paint(now);
    }
    if (anim || level > 0.01 || (!calm && now - touched < IDLE_STOP)) wake();
  }
  function wake() {
    if (!raf && !dead) raf = requestAnimationFrame(frame);
  }
  function touch() {
    touched = performance.now();
    wake();
  }
  function rebuild() {
    if (dead) return;
    build();
    last = 0;
    touch();
  }
  const light = window.matchMedia?.('(prefers-color-scheme: light)');
  window.addEventListener('resize', rebuild);
  window.addEventListener('pointerdown', touch, { passive: true });
  window.addEventListener('scroll', touch, { passive: true });
  document.addEventListener('visibilitychange', touch);
  light?.addEventListener?.('change', rebuild);
  document.fonts?.ready?.then(rebuild).catch(() => {});
  build();
  paint(performance.now());
  wake();

  return {
    setLevel(v, sec = 6) {
      anim = { from: level, to: v, t0: performance.now(), ms: Math.max(1, sec * 1000) };
      touch();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', rebuild);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('scroll', touch);
      document.removeEventListener('visibilitychange', touch);
      light?.removeEventListener?.('change', rebuild);
      canvas.remove();
      document.body.classList.remove('has-scene');
    },
  };
}

/** 湯の図の、ひざ（ふだんの水面）と肩（満ちたとき）に、景色の水面を合わせる。 */
export function figureLines(fig) {
  return () => {
    let top = 0;
    for (let e = fig; e; e = e.offsetParent) top += e.offsetTop;
    const hgt = fig.offsetHeight || 280;
    return { rest: Math.round(top + hgt * 0.7), full: Math.round(top + hgt * 0.27) };
  };
}
