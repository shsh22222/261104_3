// 一枚の canvas に、いま出ている場面を描く。
//   home  … 連が踊る演舞場（つつける）
//   news  … 速報の中継
//   toss  … 胴上げ
//   quiet … 太鼓を止めた夜
import { C, INK, Confetti, HERO, Sprite, drawCloud, drawDancer, drawLandmark, drawLantern, drawProp, drawTalkingProp, lookOf, mix, skyFor } from './draw.js';
import { LANDMARKS, TOP, altitudeOf, landmarkAt } from './altitude.js';
import { CAST, SHOUTS } from './news.js';
import { rng } from './rand.js';
import * as sound from './sound.js';

const FONT = '"Dela Gothic One", "Hiragino Kaku Gothic StdN", "Noto Sans JP", sans-serif';
export const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };

const starRand = rng(12);
const STARS = Array.from({ length: 70 }, () => [starRand.next(), starRand.next()]);

export class Stage {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.confetti = new Confetti();
    this.floats = []; // 飛び出す文字
    this.scene = null;
    this.last = performance.now();
    this.hidden = false;
    this.resize();
    addEventListener('resize', () => this.resize());
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.hidden && this.scene) this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = this.cv.clientWidth;
    this.h = this.cv.clientHeight;
    this.cv.width = Math.round(this.w * this.dpr);
    this.cv.height = Math.round(this.h * this.dpr);
  }
  set(scene) {
    this.scene = scene;
    this.floats = [];
  }
  float(text, x, y, color = C.red, size = 34) {
    this.floats.push({ text, x: Math.max(70, Math.min(this.w - 70, x)), y, color, size, t: 0, r: calm.matches ? 0 : (Math.random() - 0.5) * 0.4 });
    if (this.floats.length > 9) this.floats.shift();
  }
  frame(dt) {
    const { g, w, h, dpr } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.scene.draw(g, w, h, dt, sound.beat());
    this.confetti.draw(g, dt, h);
    for (const f of this.floats) {
      f.t += dt;
      const k = Math.min(1, f.t / 0.12);
      g.save();
      g.globalAlpha = Math.max(0, Math.min(1, (0.95 - f.t) * 4));
      g.translate(f.x, f.y - f.t * 70);
      g.rotate(f.r);
      g.scale(0.5 + k * 0.5, 0.5 + k * 0.5);
      g.font = `${f.size}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = f.size * 0.26;
      g.strokeStyle = '#fff';
      g.strokeText(f.text, 0, 0);
      g.fillStyle = f.color;
      g.fillText(f.text, 0, 0);
      g.restore();
    }
    this.floats = this.floats.filter((f) => f.t < 0.95);
  }
}

// ---- 演舞場 ---------------------------------------------------------------
const TITLE = [...'えらいこっちゃ'];

// 舞台の並び。手前ほど大きい。i=0 がいちばん新しい人
function slots(w, top, ground) {
  const room = ground - top;
  const s0 = Math.max(36, Math.min(w * 0.36, room * 0.44, 170));
  const rows = [
    { s: 0.84, y: 0.0, n: 4 },
    { s: 0.68, y: 0.2, n: 5 },
    { s: 0.54, y: 0.36, n: 7 },
    { s: 0.43, y: 0.49, n: 9 },
    { s: 0.34, y: 0.6, n: 11 },
  ];
  const out = [];
  rows.forEach((r, ri) => {
    const s = s0 * r.s;
    const per = Math.max(r.n, Math.min(16, Math.floor(w / (s * 0.9))));
    const list = [];
    for (let i = 0; i < per; i++) {
      const u = (i + 0.5) / per;
      if (ri === 0 && Math.abs(u - 0.5) * w < s0 * 0.5) continue; // まんなかは主役の場所
      list.push({ x: u * w, y: ground - r.y * s0 * 1.25 - (i % 2) * s * 0.07, s, row: ri });
    }
    // 中央から埋まるように
    list.sort((a, b) => Math.abs(a.x - w / 2) - Math.abs(b.x - w / 2));
    out.push(...list);
  });
  return { list: out, s0 };
}

export class Home {
  constructor({ members, rect, hour, onPat }) {
    this.rect = rect; // () => {top,bottom} 舞台に使ってよい範囲
    this.hour = hour;
    this.onPat = onPat;
    this.kick = new Map();
    this.setMembers(members);
  }
  setMembers(members) {
    this.members = members
      .slice(-60)
      .reverse()
      .map((m) => ({ ...m, look: lookOf(rng(m.seed)) }));
  }
  layout(w) {
    const { top, bottom } = this.rect();
    const ground = bottom - 22;
    const key = `${w}|${top}|${ground}|${this.members.length}`;
    if (key !== this.key) {
      this.key = key;
      const { list, s0 } = slots(w, top + 90, ground);
      this.s0 = s0;
      this.placed = this.members.slice(0, list.length).map((m, i) => ({ ...list[i], m }));
      this.placed.sort((a, b) => a.y - b.y);
      this.ground = ground;
      this.top = top;
    }
  }
  draw(g, w, h, dt, beat) {
    this.layout(w);
    const p = skyFor(this.hour);
    const { ground, s0 } = this;
    const stageTop = ground - s0 * 1.02;
    g.fillStyle = p.sky;
    g.fillRect(0, 0, w, h);
    if (p.night > 0.5) {
      g.fillStyle = '#fff6cc';
      STARS.slice(0, 40).forEach(([x, y], i) => {
        const r = 2 + Math.sin(beat * 0.8 + i) * 0.8;
        g.fillRect(x * w, y * (stageTop - 40), r, r);
      });
      g.beginPath();
      g.arc(w * 0.84, this.top + 128, 22, 0, 7);
      g.fillStyle = '#ffe9a8';
      g.fill();
    }
    const drift = calm.matches ? 0 : beat * 2;
    drawCloud(g, ((w * 0.2 + drift) % (w + 160)) - 40, stageTop - s0 * 0.86, 38, p.cloud);
    drawCloud(g, ((w * 0.86 + drift * 0.6) % (w + 160)) - 40, stageTop - s0 * 0.62, 52, p.cloud);
    // 眉山（まゆのかたちの山）
    const hill = (cx, rw, rh, y, color) => {
      g.beginPath();
      g.moveTo(cx - rw, y);
      g.bezierCurveTo(cx - rw * 0.6, y - rh, cx + rw * 0.3, y - rh * 1.35, cx + rw, y);
      g.closePath();
      g.fillStyle = color;
      g.fill();
    };
    hill(w * 0.76, w * 0.62, s0 * 0.62, stageTop, p.far);
    hill(w * 0.26, w * 0.68, s0 * 0.5, stageTop, p.hill);
    // 桟敷。見る阿呆たち
    g.fillStyle = INK;
    g.fillRect(0, stageTop - 24, w, 26);
    const n = Math.ceil(w / 13);
    for (let i = 0; i < n; i++) {
      const up = Math.max(0, Math.sin(beat * Math.PI + i * 0.9)) * 4;
      g.beginPath();
      g.arc(i * 13 + 6, stageTop - 24 - up, 6.4, 0, 7);
      g.fillStyle = ['#ffe3cc', '#ffb3c1', '#ffffff', '#e9b98c', '#8fd0c0'][(i * 7) % 5];
      g.fill();
    }
    g.fillStyle = C.red;
    g.fillRect(0, stageTop - 15, w, 17);
    g.fillStyle = '#fff';
    for (let x = -10; x < w; x += 34) g.fillRect(x, stageTop - 15, 17, 17);
    // 地面
    g.fillStyle = p.ground;
    g.fillRect(0, stageTop + 2, w, h);
    g.fillStyle = 'rgba(255,255,255,.16)';
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(w / 2 + i * w * 0.13, stageTop + 2);
      g.lineTo(w / 2 + i * w * 0.3 - 6, ground + 60);
      g.lineTo(w / 2 + i * w * 0.3 + 6, ground + 60);
      g.fill();
    }
    // 提灯で題字
    const ls = Math.min(46, (w - 20) / 7.4);
    const gap = ls * 1.04;
    const lx = w / 2 - gap * 3;
    const ly = this.top + 8;
    g.beginPath();
    g.moveTo(0, ly - 10);
    g.quadraticCurveTo(w / 2, ly + 26, w, ly - 10);
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.stroke();
    TITLE.forEach((ch, i) => {
      const x = lx + gap * i;
      const u = x / w;
      const y = ly - 10 + 72 * u * (1 - u) * 0.98;
      drawLantern(g, x, y, ls, ch, i % 2 ? '#ffffff' : C.red, calm.matches ? 0 : Math.sin(beat * Math.PI * 0.5 + i * 0.7) * 0.07, FONT);
    });
    // 影 → 踊り子
    let budget = 3; // 描きためは、一コマに三人まで
    const cast = [...this.placed, { x: w / 2, y: ground + 4, s: s0, hero: true, m: { id: 'hero', look: HERO } }];
    for (const c of cast) {
      const k = this.kick.get(c.m.id);
      let jump = 0;
      let rot = 0;
      let face = 'calm';
      if (k) {
        k.t += dt;
        const u = k.t / 0.62;
        if (u >= 1) this.kick.delete(c.m.id);
        else {
          jump = Math.sin(u * Math.PI) * c.s * 0.55;
          rot = calm.matches ? 0 : k.spin * u * Math.PI * 2;
          face = 'joy';
        }
      }
      g.beginPath();
      g.ellipse(c.x, c.y - 1, c.s * 0.33 * (1 - jump / (c.s * 1.6)), c.s * 0.06, 0, 0, 7);
      g.fillStyle = 'rgba(20,32,92,.28)';
      g.fill();
      const t = calm.matches ? 0.25 : beat + (c.row ? (c.row % 2) * 0.12 : 0);
      const flip = !c.hero && c.m.seed % 2 === 1;
      if (!c.hero && !k) {
        if (!c.sprite && budget > 0) {
          budget -= 1;
          c.sprite = new Sprite(c.m.look, c.m.prop, c.s, Math.min(devicePixelRatio || 1, c.row ? 1.5 : 2));
        }
        if (c.sprite) {
          c.sprite.draw(g, c.x, c.y, t, flip);
          continue;
        }
      }
      drawDancer(g, c.x, c.y, c.s, c.m.look, { t, jump, rot, face, prop: c.hero ? null : c.m.prop, flip });
    }
  }
  tap(x, y) {
    if (!this.placed) return false;
    const w = this.key.split('|')[0];
    const all = [...this.placed, { x: w / 2, y: this.ground + 4, s: this.s0, m: { id: 'hero' } }].reverse();
    const hit = all.find((c) => Math.abs(x - c.x) < c.s * 0.42 && y < c.y + 8 && y > c.y - c.s * 1.15);
    if (!hit) return false;
    this.kick.set(hit.m.id, { t: 0, spin: Math.random() < 0.3 ? (Math.random() < 0.5 ? 1 : -1) : 0 });
    this.onPat?.(hit.m, hit.x, hit.y - hit.s * 1.15);
    return true;
  }
  wave() {
    this.placed?.forEach((c, i) => setTimeout(() => this.kick.set(c.m.id, { t: 0, spin: 0 }), i * 40));
    this.kick.set('hero', { t: 0, spin: 1 });
  }
}

function glint(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const k = i % 2 ? r * 0.24 : r;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
}

// ---- 速報 -----------------------------------------------------------------
export class News {
  constructor({ prop }) {
    this.prop = prop;
    this.t = 0;
    this.who = null; // null のあいだは本人の会見
  }
  speaker(cast) {
    this.who = cast;
    this.t = 0;
  }
  draw(g, w, h, dt, beat) {
    this.t += dt;
    const bg = this.who ? { prop: C.yellow, god: '#5cc8ea', alien: C.indigo, cat: '#ffb3c1', dog: '#8fd0c0', granny: '#ffb3c1', judge: '#d9a066', robot: C.teal }[this.who] || C.teal : C.yellow;
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 斜めの帯
    g.save();
    g.globalAlpha = 0.16;
    g.fillStyle = '#fff';
    const off = calm.matches ? 0 : (performance.now() / 40) % 120;
    for (let x = -h - 120 + off; x < w + 120; x += 120) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + h * 0.5, 0);
      g.lineTo(x + h * 0.5 + 60, 0);
      g.lineTo(x + 60, h);
      g.fill();
    }
    g.restore();
    const u = Math.min(1, this.t / 0.28);
    const pop = calm.matches ? 1 : 1 + Math.sin(u * Math.PI) * 0.12;
    const s = Math.min(w * 0.62, h * 0.31) * pop;
    const y = h * 0.54;
    if (this.who === 'prop') {
      drawTalkingProp(g, this.prop, w / 2, y - s * 0.42, s * 0.95, beat);
    } else if (this.who) {
      drawDancer(g, w / 2, y, s, { eye: 0, mouth: 1, w: 1.05, gap: 0.13, obi: C.red, ...CAST[this.who] }, { t: beat, pose: 'talk' });
    } else {
      // 会見席
      const yy = h * 0.72;
      drawDancer(g, w / 2, yy, s, HERO, { t: beat, pose: 'talk', prop: this.prop });
      const dw = Math.min(w * 0.94, s * 1.9);
      const dy = yy - s * 0.24;
      g.fillStyle = '#fff';
      g.fillRect(w / 2 - dw / 2, dy, dw, h - dy);
      g.fillStyle = C.red;
      for (let x = 0; x < 9; x += 2) g.fillRect(w / 2 - dw / 2 + (x * dw) / 9, dy, dw / 9, h - dy);
      g.fillStyle = INK;
      g.fillRect(w / 2 - dw / 2 - 8, dy - 8, dw + 16, 18);
      g.fillStyle = '#fff';
      g.strokeStyle = INK;
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(w / 2 - s * 0.52, dy + s * 0.16, s * 1.04, s * 0.27, 6);
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      g.font = `${s * 0.15}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('緊急記者会見', w / 2, dy + s * 0.305);
      for (let i = 0; i < 7; i++) {
        g.save();
        g.translate(w / 2 + (i - 3) * s * 0.14, dy - s * 0.09);
        g.rotate((i - 3) * 0.13);
        g.fillStyle = INK;
        g.fillRect(-2, -s * 0.02, 4, s * 0.12);
        g.beginPath();
        g.ellipse(0, -s * 0.05, s * 0.036, s * 0.05, 0, 0, 7);
        g.fillStyle = [C.red, '#fff', C.teal][i % 3];
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = INK;
        g.stroke();
        g.restore();
      }
      // カメラのフラッシュ（まぶしすぎない、星のまたたき）
      if (!calm.matches) {
        for (let i = 0; i < 4; i++) {
          const ph = (this.t * 1.3 + i * 0.27) % 1;
          if (ph < 0.3) glint(g, w * (0.12 + ((i * 0.31) % 0.8)), h * (0.3 + (i % 3) * 0.09), 34 * Math.sin((ph / 0.3) * Math.PI));
        }
      }
    }
  }
}

// ---- 胴上げ ----------------------------------------------------------------
const BASE = [1.7, 3.9, 6.6, 9.4, 12]; // 何も押さなくても、ここまでは上がる
const UP = [0.95, 1.15, 1.4, 1.7, 2.5];
const DOWN = [0.8, 0.95, 1.15, 1.4, 1.9];
const HANG = [0.05, 0.05, 0.1, 0.15, 1.1];

export class Toss {
  constructor({ stage, prop, members, onThrow, onLand, onEnd }) {
    Object.assign(this, { stage, prop, onThrow, onLand, onEnd });
    this.crowd = members.slice(-9).map((m) => lookOf(rng(m.seed)));
    const r = rng(7);
    while (this.crowd.length < 9) this.crowd.push(lookOf(r));
    this.n = -1; // 何回目の胴上げか
    this.t = 0;
    this.p = 0;
    this.bonus = 0;
    this.perfect = 0;
    this.spin = 0;
    this.spinV = 0;
    this.phase = 'ready';
    this.best = 0;
    this.shake = 0;
    this.done = false;
  }
  target(i) {
    return Math.min(TOP, BASE[i] + this.bonus);
  }
  launch(grade) {
    this.n += 1;
    if (grade === 'perfect') {
      this.perfect += 1;
      this.bonus += 1.12; // 四回とも決めると、画面の外に届く
    } else if (grade === 'good') this.bonus += 0.5;
    this.phase = 'air';
    this.t = 0;
    this.spinV = calm.matches ? 0 : grade === 'perfect' ? 7 : 2.4;
    this.shake = calm.matches ? 0 : grade === 'perfect' ? 1 : 0.4;
    sound.fx(grade === 'perfect' ? 'perfect' : 'throw');
    const { w, h, confetti } = this.stage;
    confetti.burst(w / 2, h * 0.72, grade === 'perfect' ? 60 : 18, grade === 'perfect' ? 1.2 : 0.8);
    this.stage.float({ perfect: 'どんぴしゃ！', good: 'わっしょい！', auto: 'みんなが投げた！' }[grade], w / 2, h * 0.5, grade === 'perfect' ? C.red : C.indigo, grade === 'perfect' ? 48 : 36);
    this.onThrow?.(this.n + 1, grade);
  }
  // 着地までの残り時間（秒）
  left() {
    return UP[this.n] + HANG[this.n] + DOWN[this.n] - this.t;
  }
  tap(x, y) {
    if (this.done || this.phase === 'end') return;
    if (this.phase === 'ready') {
      if (this.t > 0.35) this.launch('good');
      return;
    }
    const left = this.left();
    if (this.n < 4 && left < 0.3) {
      this.launch(Math.abs(left) < 0.13 ? 'perfect' : 'good');
      return;
    }
    // 空中で押すと、ひと回転。高さもほんの少し伸びる
    this.spinV = calm.matches ? 0 : Math.min(16, this.spinV + 3.4);
    if (this.t < UP[this.n]) this.bonus = Math.min(this.bonus + 0.035, 6);
    sound.fx('tap');
    this.stage.float(SHOUTS[Math.floor(Math.random() * SHOUTS.length)], x, y, [C.red, C.indigo, C.teal][Math.floor(Math.random() * 3)], 30);
  }
  step(dt) {
    this.t += dt;
    if (this.phase === 'ready') {
      if (this.t > 2.6) this.launch('auto');
      return;
    }
    if (this.phase === 'end') {
      if (this.t > 1.1 && !this.done) {
        this.done = true;
        this.onEnd({ p: this.best, landmark: landmarkAt(this.best).name, altitude: altitudeOf(this.best), perfect: this.perfect });
      }
      return;
    }
    const i = this.n;
    const top = this.target(i);
    if (this.t < UP[i]) this.p = top * (1 - (1 - this.t / UP[i]) ** 2.2);
    else if (this.t < UP[i] + HANG[i]) this.p = top;
    else this.p = Math.max(0, top * (1 - ((this.t - UP[i] - HANG[i]) / DOWN[i]) ** 2));
    this.best = Math.max(this.best, this.p);
    this.spin += this.spinV * dt;
    this.spinV *= 1 - 0.9 * dt;
    const left = this.left();
    if (left < 0.35) this.spin += (Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2 - this.spin) * Math.min(1, dt * 14);
    if (i < 4) {
      if (left < -0.17) this.launch('auto');
    } else if (left <= 0) {
      this.phase = 'end';
      this.t = 0;
      this.p = 0;
      this.spin = 0;
      this.shake = calm.matches ? 0 : 1.4;
      this.onLand?.();
      sound.fx('land');
      sound.fx('cheer');
      const { w, h, confetti } = this.stage;
      confetti.burst(w / 2, h * 0.6, 120, 1.5);
      this.stage.float('おかえり！', w / 2, h * 0.4, C.red, 54);
    }
  }
  skyAt(p) {
    const stops = [
      [0, '#ffd21f'], [2, '#ffd21f'], [2.8, '#fff0a8'], [3.4, '#d2f1f2'], [4.2, '#7fd6e8'], [7, '#3b93dc'], [8.4, '#17348f'], [9.6, '#0b1550'], [14.6, '#080d38'], [15.4, '#3f7fd0'], [16, '#bfe6ff'], [16.7, '#ffffff'], [18, '#ffffff'],
    ];
    for (let i = 1; i < stops.length; i++) {
      if (p <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (p - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    }
    return '#ffffff';
  }
  draw(g, w, h, dt, beat) {
    this.step(dt);
    const p = this.p;
    const space = Math.max(0, Math.min(1, (p - 8) / 1.4)) * (1 - Math.max(0, Math.min(1, (p - 14.7) / 0.7)));
    this.shake = Math.max(0, this.shake - dt * 3);
    const sk = this.shake * 9;
    g.fillStyle = this.skyAt(p);
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk);
    const unit = h * 0.62; // 目印ひとつぶんの画面の高さ
    const eyeY = h * 0.5;
    const vel = Math.abs(p - (this.prev ?? p)) / Math.max(dt, 0.001);
    this.prev = p;
    // 星
    if (space > 0) {
      g.fillStyle = `rgba(255,255,255,${space})`;
      const len = calm.matches ? 2 : Math.min(60, 2 + vel * 5);
      STARS.forEach(([x, y], i) => g.fillRect(x * w, (y * h + (calm.matches ? 0 : p * (30 + (i % 4) * 26))) % h, 2, len));
    }
    // 雲と速度線
    if (p > 1.6 && p < 9 && !calm.matches) {
      for (let i = 0; i < 9; i++) {
        const y = eyeY - (3 + i * 0.62 - p) * unit * 1.3;
        if (y > -80 && y < h + 80) drawCloud(g, (i * 173) % w, y, 46 + (i % 3) * 22, 'rgba(255,255,255,.92)');
      }
    }
    if (vel > 3 && !calm.matches) {
      g.fillStyle = space > 0.4 || p > 15 ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.6)';
      for (let i = 0; i < 12; i++) g.fillRect((i * 89 + 30) % w, (i * 211 + performance.now() * 1.4) % h, 3, Math.min(200, vel * 13));
    }
    // 地上
    const ground = h * 0.8;
    const gy = ground + p * unit * 1.1;
    if (gy - h * 0.6 < h + 200 && !(calm.matches && p > 0.7)) this.drawGround(g, w, h, calm.matches ? ground : gy, beat);
    // 目印。せりふは最後に、本人より手前に描く
    const says = [];
    for (let i = 1; i <= TOP; i++) {
      const d = i - p;
      const L = LANDMARKS[i];
      const size = Math.min(w * 0.36, 175);
      const side = i % 2 ? 0.24 : 0.76;
      const cx = L.id === 'outside' || L.id === 'edge' ? w / 2 : w * side;
      if (calm.matches) {
        const a = 1 - Math.abs(d) * 2;
        if (a > 0) {
          g.globalAlpha = Math.min(1, a * 2);
          drawLandmark(g, L.id, cx, h * 0.26, size, beat * 0.5);
          this.caption(g, L, cx, h * 0.26 + size * 0.86, w);
          g.globalAlpha = 1;
        }
        continue;
      }
      // 目印は、自分より少し上に見える
      const y = eyeY - h * 0.2 - d * unit;
      if (y < -size * 1.4 || y > h + size * 1.4) continue;
      drawLandmark(g, L.id, cx, y, size, beat * 0.5);
      if (vel < 5) says.push([L, cx, y + size * 0.86]);
    }
    // 本人
    const s = Math.min(w * 0.36, h * 0.2, 160);
    const nearGround = Math.max(0, 1 - p / 0.7);
    const py = eyeY + s * 0.5 + (ground - s * 0.72 - eyeY - s * 0.5) * nearGround;
    const squash = this.phase === 'ready' ? Math.sin(Math.min(1, this.t / 2.6) * Math.PI * 6) * 4 : 0;
    drawDancer(g, w / 2, py + squash, s, HERO, { t: beat, pose: 'fly', rot: this.spin, face: this.phase === 'end' || p < 0.4 ? 'joy' : 'wow' });
    if (Math.abs(this.spinV) < 6 && p > 0.3) drawProp(g, this.prop, w / 2 + s * 0.62, py - s * 1.02 + Math.sin(beat * 2) * 6, s * 0.34, Math.sin(beat) * 0.5);
    for (const [L, x, y] of says) this.caption(g, L, x, y, w);
    // 受け止める手と、合図の輪
    if (gy - s < h + 60 || (this.phase === 'air' && this.left() < 0.9)) this.drawRing(g, w, ground - s * 0.35, s);
    g.restore();
  }
  drawRing(g, w, y, s) {
    if (this.phase !== 'air' || this.n >= 4) return;
    const left = this.left();
    if (left > 0.9) return;
    const k = Math.max(0, left / 0.9);
    const hot = Math.abs(left) < 0.13;
    g.lineWidth = 6;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.arc(w / 2, y, s * 0.62, 0, 7);
    g.stroke();
    g.lineWidth = hot ? 14 : 8;
    g.strokeStyle = hot ? C.red : INK;
    g.beginPath();
    g.arc(w / 2, y, s * (0.62 + k * 1.5), 0, 7);
    g.stroke();
  }
  drawGround(g, w, h, gy, beat) {
    g.fillStyle = '#f3a21b';
    g.fillRect(0, gy - 8, w, h);
    g.fillStyle = INK;
    g.fillRect(0, gy - 12, w, 6);
    const s = Math.min(w * 0.3, h * 0.17, 140);
    const near = this.phase === 'ready' || (this.phase === 'air' && (this.left() < 0.5 || this.t < 0.3)) || this.phase === 'end';
    const ex = this.phase === 'end';
    this.crowd.forEach((look, i) => {
      const back = i < 4;
      const u = back ? (i + 0.5) / 4 : (i - 4 + 0.5) / 5;
      const x = w / 2 + (u - 0.5) * Math.min(w * 1.02, s * 4.6);
      const y = gy + (back ? s * 0.12 : s * 0.58);
      const jump = near ? Math.abs(Math.sin(beat * Math.PI + i)) * s * (ex ? 0.3 : 0.07) : 0;
      drawDancer(g, x, y, s * (back ? 0.86 : 1), look, { t: beat + i * 0.2, pose: 'up', jump, face: ex ? 'joy' : this.phase === 'air' && !near ? 'wow' : 'joy' });
    });
  }
  caption(g, L, x, y, w) {
    if (!L.line) return;
    g.save();
    g.font = `700 15px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif`;
    const tw = Math.max(g.measureText(L.line).width, g.measureText(L.name).width) + 26;
    const cx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, x));
    g.fillStyle = '#fff';
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(cx - tw / 2, y - 26, tw, 52, 12);
    g.fill();
    g.stroke();
    g.fillStyle = '#c4240f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 13px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif`;
    g.fillText(L.name, cx, y - 11);
    g.fillStyle = INK;
    g.font = `700 15px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif`;
    g.fillText(L.line, cx, y + 10);
    g.restore();
  }
}

// ---- 太鼓を止めた夜 ----------------------------------------------------------
export class Quiet {
  constructor() {
    this.look = lookOf(rng(20));
    this.t = 0;
  }
  draw(g, w, h, dt) {
    this.t += dt;
    g.fillStyle = '#14205c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,246,204,.7)';
    for (const [x, y] of STARS.slice(0, 34)) g.fillRect(x * w, y * h * 0.3, 2, 2);
    g.beginPath();
    g.arc(w * 0.72, h * 0.1, 26, 0, 7);
    g.fillStyle = '#ffe9a8';
    g.fill();
    const y = h * 0.36;
    g.fillStyle = '#0d1642';
    g.fillRect(0, y - 6, w, h);
    const s = Math.min(w * 0.3, h * 0.17, 140);
    const br = Math.sin(this.t * 0.9) * 0.2;
    drawDancer(g, w / 2 - s * 0.42, y + 14, s, { ...HERO, hat: 'none', mouth: 0 }, { t: br, pose: 'sit' });
    drawDancer(g, w / 2 + s * 0.42, y + 14, s, { ...this.look, hat: 'none', acc: 'none', eye: 0, mouth: 0 }, { t: br, pose: 'sit' });
  }
}
