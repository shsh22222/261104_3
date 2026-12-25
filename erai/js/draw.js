// 絵はぜんぶ、その場で描く（画像は使わない）。太い藍の線と、べた塗り。
export const INK = '#14205c';
export const C = { yellow: '#ffd21f', red: '#e3311d', indigo: '#17348f', teal: '#1f9bb5', white: '#ffffff', pink: '#ffb3c1' };
const TAU = Math.PI * 2;

// ---- 小道具 -------------------------------------------------------------
function el(g, x, y, rx, ry = rx, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function poly(g, pts, close = true) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}
function paint(g, fill, line = INK) {
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (line) {
    g.strokeStyle = line;
    g.stroke();
  }
}
function line(g, pts, color, w) {
  poly(g, pts, false);
  g.strokeStyle = color;
  if (w) g.lineWidth = w;
  g.stroke();
}

// ---- 題材の物。原点が中心、だいたい 1×1 の大きさ ----------------------------
const PROPS = {
  glass(g) {
    poly(g, [[-0.3, -0.42], [0.3, -0.42], [0.22, 0.42], [-0.22, 0.42]]);
    paint(g, '#fff');
    poly(g, [[-0.265, -0.12], [0.265, -0.12], [0.205, 0.38], [-0.205, 0.38]]);
    paint(g, '#5cc8ea', null);
    poly(g, [[-0.3, -0.42], [0.3, -0.42], [0.22, 0.42], [-0.22, 0.42]]);
    paint(g, null);
  },
  futon(g) {
    rr(g, -0.55, -0.1, 1.1, 0.42, 0.14);
    paint(g, '#fff');
    rr(g, -0.3, -0.2, 0.86, 0.44, 0.16);
    paint(g, C.red);
    for (const [x, y] of [[-0.1, -0.04], [0.14, 0.08], [0.36, -0.04]]) {
      el(g, x, y, 0.055);
      paint(g, C.yellow, null);
    }
    rr(g, -0.62, -0.26, 0.32, 0.24, 0.09);
    paint(g, '#fff');
  },
  clock(g) {
    el(g, -0.27, -0.34, 0.15);
    paint(g, C.yellow);
    el(g, 0.27, -0.34, 0.15);
    paint(g, C.yellow);
    el(g, 0, 0.04, 0.4);
    paint(g, '#fff');
    line(g, [[0, -0.18], [0, 0.04], [0.16, 0.12]], INK);
  },
  air(g) {
    for (const [x, y, r] of [[-0.26, 0.14, 0.24], [0.1, -0.12, 0.3], [0.38, 0.22, 0.16]]) {
      el(g, x, y, r);
      paint(g, '#dff5ff');
    }
  },
  eye(g) {
    g.beginPath();
    g.moveTo(-0.5, 0);
    g.quadraticCurveTo(0, -0.5, 0.5, 0);
    g.quadraticCurveTo(0, 0.5, -0.5, 0);
    paint(g, '#fff');
    el(g, 0, 0, 0.17);
    paint(g, INK, null);
  },
  phone(g) {
    rr(g, -0.27, -0.46, 0.54, 0.92, 0.1);
    paint(g, INK);
    rr(g, -0.2, -0.36, 0.4, 0.68, 0.03);
    paint(g, C.yellow, null);
  },
  brush(g) {
    g.save();
    g.rotate(-0.5);
    rr(g, -0.55, -0.06, 1.1, 0.13, 0.06);
    paint(g, C.teal);
    rr(g, 0.24, -0.27, 0.27, 0.22, 0.03);
    paint(g, '#fff');
    g.restore();
  },
  bath(g) {
    for (const [x, y, r] of [[-0.24, -0.22, 0.14], [0.02, -0.3, 0.18], [0.26, -0.2, 0.13]]) {
      el(g, x, y, r);
      paint(g, '#fff');
    }
    poly(g, [[-0.46, -0.14], [0.46, -0.14], [0.36, 0.36], [-0.36, 0.36]]);
    paint(g, '#e8a95a');
    line(g, [[-0.42, 0.1], [0.42, 0.1]], INK);
  },
  roll(g) {
    rr(g, -0.02, -0.02, 0.42, 0.48, 0.02);
    paint(g, '#fff');
    rr(g, -0.4, -0.32, 0.8, 0.5, 0.12);
    paint(g, '#fff');
    el(g, -0.32, -0.07, 0.12, 0.25);
    paint(g, '#e8d3b4');
  },
  shirt(g) {
    poly(g, [[-0.18, -0.36], [0.18, -0.36], [0.5, -0.16], [0.36, 0.06], [0.25, 0], [0.25, 0.4], [-0.25, 0.4], [-0.25, 0], [-0.36, 0.06], [-0.5, -0.16]]);
    paint(g, C.teal);
    el(g, 0, -0.36, 0.13, 0.09);
    paint(g, '#fff');
  },
  broom(g) {
    g.save();
    g.rotate(0.45);
    rr(g, -0.045, -0.6, 0.09, 0.75, 0.03);
    paint(g, '#c98645');
    poly(g, [[-0.12, 0.12], [0.12, 0.12], [0.28, 0.52], [-0.28, 0.52]]);
    paint(g, C.yellow);
    line(g, [[-0.15, 0.22], [0.15, 0.22]], C.red);
    g.restore();
  },
  trash(g) {
    g.beginPath();
    g.moveTo(-0.08, -0.26);
    g.bezierCurveTo(-0.6, -0.1, -0.5, 0.42, -0.3, 0.42);
    g.lineTo(0.3, 0.42);
    g.bezierCurveTo(0.5, 0.42, 0.6, -0.1, 0.08, -0.26);
    g.closePath();
    paint(g, '#8fd0c0');
    poly(g, [[-0.2, -0.46], [0, -0.26], [0.2, -0.46], [0.09, -0.2], [-0.09, -0.2]]);
    paint(g, '#8fd0c0');
  },
  pan(g) {
    rr(g, 0.3, -0.07, 0.5, 0.13, 0.05);
    paint(g, INK);
    el(g, 0, 0, 0.42, 0.3);
    paint(g, '#4a5268');
    el(g, -0.02, -0.02, 0.25, 0.17);
    paint(g, '#fff', null);
    el(g, 0, -0.03, 0.1, 0.08);
    paint(g, '#ffb21f', null);
  },
  rice(g) {
    el(g, 0, -0.08, 0.38, 0.28);
    paint(g, '#fff');
    g.beginPath();
    g.moveTo(-0.45, -0.04);
    g.bezierCurveTo(-0.42, 0.3, -0.2, 0.36, -0.14, 0.38);
    g.lineTo(0.14, 0.38);
    g.bezierCurveTo(0.2, 0.36, 0.42, 0.3, 0.45, -0.04);
    g.closePath();
    paint(g, C.red);
  },
  mail(g) {
    rr(g, -0.46, -0.3, 0.92, 0.62, 0.04);
    paint(g, '#fff');
    line(g, [[-0.44, -0.27], [0, 0.08], [0.44, -0.27]], INK);
    el(g, 0, 0.08, 0.09);
    paint(g, C.red, null);
  },
  tel(g) {
    rr(g, -0.36, -0.06, 0.72, 0.44, 0.12);
    paint(g, C.red);
    el(g, 0, 0.16, 0.13);
    paint(g, '#fff');
    g.beginPath();
    g.moveTo(-0.5, -0.06);
    g.quadraticCurveTo(-0.5, -0.4, 0, -0.4);
    g.quadraticCurveTo(0.5, -0.4, 0.5, -0.06);
    g.lineTo(0.27, -0.06);
    g.quadraticCurveTo(0.25, -0.2, 0, -0.2);
    g.quadraticCurveTo(-0.25, -0.2, -0.27, -0.06);
    g.closePath();
    paint(g, C.red);
  },
  flower(g) {
    line(g, [[0, 0.5], [0, 0]], '#2f8f4e');
    for (let i = 0; i < 6; i++) {
      el(g, Math.cos((i * TAU) / 6) * 0.22, -0.14 + Math.sin((i * TAU) / 6) * 0.22, 0.15);
      paint(g, C.pink);
    }
    el(g, 0, -0.14, 0.14);
    paint(g, C.yellow);
  },
  heart(g) {
    heartPath(g);
    paint(g, C.red);
  },
  crack(g) {
    heartPath(g);
    paint(g, C.pink);
    line(g, [[0.02, -0.24], [-0.1, -0.04], [0.09, 0.08], [-0.02, 0.36]], INK);
  },
  umbrella(g) {
    line(g, [[0, -0.1], [0, 0.4]], INK);
    g.beginPath();
    g.arc(0.08, 0.4, 0.08, 0, Math.PI);
    g.stroke();
    g.beginPath();
    g.moveTo(-0.52, 0.02);
    g.quadraticCurveTo(-0.44, -0.46, 0, -0.48);
    g.quadraticCurveTo(0.44, -0.46, 0.52, 0.02);
    g.quadraticCurveTo(0.34, -0.12, 0.17, 0.02);
    g.quadraticCurveTo(0, -0.12, -0.17, 0.02);
    g.quadraticCurveTo(-0.34, -0.12, -0.52, 0.02);
    paint(g, C.teal);
  },
  banana(g) {
    for (const d of [-1, 1, 0]) {
      g.beginPath();
      g.moveTo(-0.08, -0.3);
      g.quadraticCurveTo(d * 0.6 - 0.12, 0.02, d * 0.46 - 0.05, 0.36);
      g.quadraticCurveTo(d * 0.3 + 0.04, 0.12, 0.08, -0.3);
      g.closePath();
      paint(g, d ? C.yellow : '#fff3b0');
    }
    rr(g, -0.07, -0.46, 0.14, 0.2, 0.03);
    paint(g, '#a87a2c');
  },
  tear(g) {
    g.beginPath();
    g.moveTo(0, -0.48);
    g.bezierCurveTo(0.14, -0.16, 0.34, 0, 0.34, 0.18);
    g.arc(0, 0.18, 0.34, 0, Math.PI);
    g.bezierCurveTo(-0.34, 0, -0.14, -0.16, 0, -0.48);
    paint(g, '#5cc8ea');
  },
  battery(g) {
    rr(g, -0.12, -0.5, 0.24, 0.14, 0.03);
    paint(g, INK);
    rr(g, -0.26, -0.38, 0.52, 0.86, 0.08);
    paint(g, '#fff');
    rr(g, -0.19, 0.3, 0.38, 0.11, 0.02);
    paint(g, C.red, null);
  },
  zzz(g) {
    const z = (x, y, s) => line(g, [[x - s, y - s], [x + s, y - s], [x - s, y + s], [x + s, y + s]], INK);
    const w = g.lineWidth;
    g.lineWidth = w * 2;
    z(-0.26, 0.24, 0.13);
    z(0.06, 0, 0.17);
    z(0.36, -0.32, 0.12);
    g.lineWidth = w;
  },
  shoe(g) {
    g.beginPath();
    g.moveTo(-0.46, -0.26);
    g.lineTo(-0.1, -0.26);
    g.quadraticCurveTo(0.04, 0, 0.36, 0.02);
    g.quadraticCurveTo(0.54, 0.06, 0.52, 0.24);
    g.lineTo(-0.46, 0.24);
    g.closePath();
    paint(g, C.red);
    rr(g, -0.5, 0.2, 1.04, 0.14, 0.06);
    paint(g, '#fff');
  },
  book(g) {
    poly(g, [[0, -0.22], [-0.5, -0.34], [-0.5, 0.26], [0, 0.38], [0.5, 0.26], [0.5, -0.34]]);
    paint(g, '#fff');
    line(g, [[0, -0.22], [0, 0.38]], INK);
    for (const y of [-0.12, 0.04]) {
      line(g, [[-0.38, y - 0.06], [-0.12, y]], INK);
      line(g, [[0.12, y], [0.38, y - 0.06]], INK);
    }
  },
  bag(g) {
    g.beginPath();
    g.arc(0, -0.2, 0.17, Math.PI, 0);
    g.stroke();
    rr(g, -0.48, -0.2, 0.96, 0.62, 0.08);
    paint(g, '#a8643a');
    line(g, [[-0.48, 0.06], [0.48, 0.06]], INK);
    rr(g, -0.07, 0, 0.14, 0.14, 0.02);
    paint(g, C.yellow);
  },
  cart(g) {
    g.beginPath();
    g.arc(0, -0.08, 0.34, Math.PI, 0);
    g.stroke();
    el(g, -0.14, -0.14, 0.13);
    paint(g, C.red);
    rr(g, 0.04, -0.38, 0.18, 0.4, 0.03);
    paint(g, '#fff');
    poly(g, [[-0.5, -0.08], [0.5, -0.08], [0.38, 0.4], [-0.38, 0.4]]);
    paint(g, C.teal);
  },
  sock(g) {
    g.beginPath();
    g.moveTo(-0.2, -0.46);
    g.lineTo(0.14, -0.46);
    g.lineTo(0.14, 0.02);
    g.quadraticCurveTo(0.46, 0.1, 0.42, 0.3);
    g.quadraticCurveTo(0.38, 0.44, 0.16, 0.4);
    g.quadraticCurveTo(-0.2, 0.34, -0.2, 0.06);
    g.closePath();
    paint(g, C.teal);
    line(g, [[-0.2, -0.28], [0.14, -0.28]], '#fff');
    line(g, [[-0.2, -0.14], [0.14, -0.14]], '#fff');
  },
  cloud(g) {
    g.beginPath();
    g.arc(-0.28, 0.08, 0.2, Math.PI / 2, Math.PI * 1.45);
    g.arc(-0.02, -0.12, 0.27, Math.PI * 1.1, Math.PI * 1.85);
    g.arc(0.3, 0.06, 0.22, Math.PI * 1.5, Math.PI / 2);
    g.closePath();
    paint(g, '#fff');
  },
  smile(g) {
    el(g, 0, 0, 0.42);
    paint(g, C.yellow);
    el(g, -0.14, -0.1, 0.045);
    paint(g, INK, null);
    el(g, 0.14, -0.1, 0.045);
    paint(g, INK, null);
    g.beginPath();
    g.arc(0, 0.04, 0.22, 0.1, Math.PI - 0.1);
    g.closePath();
    paint(g, C.red);
  },
  star(g) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.22 : 0.5;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    paint(g, C.yellow);
  },
};

function heartPath(g) {
  g.beginPath();
  g.moveTo(0, 0.42);
  g.bezierCurveTo(-0.8, -0.1, -0.36, -0.62, 0, -0.24);
  g.bezierCurveTo(0.36, -0.62, 0.8, -0.1, 0, 0.42);
  g.closePath();
}

export const PROP_IDS = Object.keys(PROPS);

export function drawProp(g, id, x, y, s, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.lineWidth = 0.075;
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = INK;
  (PROPS[id] || PROPS.star)(g);
  g.restore();
}

// 物に顔をつける（しゃべる布団など）
export function drawTalkingProp(g, id, x, y, s, t = 0) {
  const b = Math.sin(t * Math.PI);
  g.save();
  g.translate(x, y);
  g.rotate(b * 0.05);
  g.scale(1 + b * 0.02, 1 - b * 0.02);
  drawProp(g, id, 0, 0, s);
  g.lineCap = 'round';
  g.scale(s, s);
  const dark = ['phone', 'pan'].includes(id);
  const fy = { phone: -0.04, rice: 0.14, broom: 0.3, glass: 0.1, trash: 0.1, bag: 0.2, cart: 0.14, tear: 0.16, umbrella: -0.2, banana: 0, shirt: 0.12, clock: 0.18, tel: 0.02, bath: 0.12, futon: 0.02, brush: 0.32, zzz: 0.5, eye: 0.42, flower: -0.14, sock: 0.24, book: 0.05, shoe: 0.05, roll: -0.08 }[id] ?? 0.02;
  if (id !== 'smile') {
    for (const dx of [-0.13, 0.13]) {
      el(g, dx, fy, 0.075);
      paint(g, '#fff', null);
      el(g, dx, fy + 0.01, 0.045);
      paint(g, dark ? '#000' : INK, null);
    }
    el(g, 0, fy + 0.12, 0.04, 0.03 + 0.03 * Math.abs(Math.sin(t * Math.PI * 2)));
    paint(g, C.red, null);
  }
  g.restore();
}

// ---- 阿呆 ---------------------------------------------------------------
const SKINS = ['#ffe3cc', '#ffd9b8', '#e9b98c', '#b97a4e', '#ffffff', '#ffd0d6', '#cfeaf2'];
const ROBES = ['#17348f', '#1f9bb5', '#ff8fa3', '#ffffff', '#8a6fb0', '#2f8f4e', '#ff8a1f', '#5cc8ea'];
const HATS = ['towel', 'kasa', 'hachimaki', 'towel', 'kasa', 'none'];

export function lookOf(r) {
  return {
    skin: r.pick(SKINS),
    robe: r.pick(ROBES),
    obi: r.pick([C.red, C.yellow, '#ffffff']),
    hat: r.pick(HATS),
    acc: r.next() < 0.14 ? r.pick(['glasses', 'stache']) : 'none',
    eye: Math.floor(r.next() * 4),
    mouth: Math.floor(r.next() * 4),
    w: 0.88 + r.next() * 0.3,
    gap: 0.1 + r.next() * 0.08,
  };
}

export const HERO = { skin: '#ffe3cc', robe: C.red, obi: C.yellow, hat: 'hachimaki', acc: 'none', eye: 0, mouth: 1, w: 1.02, gap: 0.14, hero: true };

function limb(g, pts, fill, w) {
  g.beginPath();
  g.moveTo(...pts[0]);
  g.quadraticCurveTo(...pts[1], ...pts[2]);
  g.strokeStyle = INK;
  g.lineWidth = w + 0.09;
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = w;
  g.stroke();
}

// 足もと中央が (x, y)。背丈がだいたい s。
// o: { t 拍, jump, rot, face:'wow'|'joy'|'calm'|'sleep', pose:'dance'|'up'|'sit'|'talk'|'fly', prop, flip }
export function drawDancer(g, x, y, s, look, o = {}) {
  const t = o.t ?? 0;
  const pose = o.pose || 'dance';
  const beat = Math.sin(t * Math.PI); // 二拍でひと揺れ
  const hop = Math.abs(Math.sin(t * Math.PI));
  const w = look.w || 1;
  const face = o.face || 'calm';
  g.save();
  g.translate(x, y - (o.jump || 0));
  if (o.rot) {
    g.translate(0, -s * 0.5);
    g.rotate(o.rot);
    g.translate(0, s * 0.5);
  }
  g.scale(o.flip ? -s : s, s);
  g.lineJoin = g.lineCap = 'round';
  const sway = pose === 'dance' ? beat * 0.09 : pose === 'talk' ? beat * 0.03 : 0;
  const sq = pose === 'dance' ? 1 + (hop - 0.5) * 0.07 : 1;

  // 足
  const lift = pose === 'dance' ? Math.max(0, beat) * 0.13 : 0;
  const lift2 = pose === 'dance' ? Math.max(0, -beat) * 0.13 : 0;
  if (pose === 'sit') {
    for (const d of [-1, 1]) {
      el(g, d * 0.2, -0.05, 0.15, 0.08);
      g.lineWidth = 0.045;
      paint(g, look.robe);
    }
  } else if (pose === 'fly') {
    limb(g, [[-0.13, -0.2], [-0.2, -0.1], [-0.26, 0.02]], look.skin, 0.1);
    limb(g, [[0.13, -0.2], [0.2, -0.1], [0.26, 0.02]], look.skin, 0.1);
  } else {
    limb(g, [[-0.13, -0.2], [-0.15 - lift * 0.6, -0.12 - lift * 0.5], [-0.14 - lift * 0.4, -0.05 - lift]], look.skin, 0.1);
    limb(g, [[0.13, -0.2], [0.15 + lift2 * 0.6, -0.12 - lift2 * 0.5], [0.14 + lift2 * 0.4, -0.05 - lift2]], look.skin, 0.1);
    g.lineWidth = 0.04;
    el(g, -0.17 - lift * 0.4, -0.03 - lift, 0.095, 0.05);
    paint(g, '#fff');
    el(g, 0.17 + lift2 * 0.4, -0.03 - lift2, 0.095, 0.05);
    paint(g, '#fff');
  }

  g.save();
  g.transform(1, 0, -sway, 1, 0, 0); // 腰から上が揺れる
  g.scale(1, sq);

  // 後ろの腕
  const arms = armsFor(pose, beat, w);
  limb(g, arms[0], look.skin, 0.1);

  // からだ（おもち型）
  const W = 0.31 * w;
  const body = () => {
    g.beginPath();
    g.moveTo(-W * 0.95, -0.14);
    g.bezierCurveTo(-W * 1.35, -0.45, -W * 1.05, -0.95, 0, -0.95);
    g.bezierCurveTo(W * 1.05, -0.95, W * 1.35, -0.45, W * 0.95, -0.14);
    g.quadraticCurveTo(0, -0.07, -W * 0.95, -0.14);
    g.closePath();
  };
  body();
  g.fillStyle = look.skin;
  g.fill();
  g.save();
  body();
  g.clip();
  g.fillStyle = look.robe;
  g.beginPath();
  g.moveTo(-0.6, -0.47);
  g.lineTo(-0.1, -0.49);
  g.lineTo(0, -0.38);
  g.lineTo(0.1, -0.49);
  g.lineTo(0.6, -0.47);
  g.lineTo(0.6, 0);
  g.lineTo(-0.6, 0);
  g.closePath();
  g.fill();
  g.lineWidth = 0.035;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = look.obi || C.yellow;
  g.fillRect(-0.6, -0.31, 1.2, 0.09);
  g.strokeRect(-0.6, -0.31, 1.2, 0.09);
  // 右側に影の面
  g.fillStyle = 'rgba(20,32,92,.12)';
  el(g, W * 1.35, -0.45, W * 0.72, 0.7);
  g.fill();
  g.restore();
  body();
  g.lineWidth = 0.05;
  g.strokeStyle = INK;
  g.stroke();

  drawFace(g, look, face, o.still ? -1 : t);
  drawHat(g, look, W);
  limb(g, arms[1], look.skin, 0.1);
  if (o.prop) drawProp(g, o.prop, 0, -1.22 + (look.hat === 'kasa' ? -0.1 : 0), 0.46, beat * 0.12);
  g.restore();
  g.restore();
}

// 踊りの姿勢は sin(拍×π) の値だけで決まるので、その値を刻んで描きためておき、使い回す。
// （大人数を毎フレーム描き直すと、古いスマホでは踊りが遅れる）
const FRAMES = 9;
export class Sprite {
  constructor(look, prop, s, dpr) {
    this.s = s;
    this.k = dpr;
    this.fw = Math.ceil(s * 1.3 * dpr);
    this.fh = Math.ceil(s * 1.72 * dpr);
    this.cv = document.createElement('canvas');
    this.cv.width = this.fw * FRAMES;
    this.cv.height = this.fh;
    const g = this.cv.getContext('2d');
    for (let i = 0; i < FRAMES; i++) {
      const b = (i / (FRAMES - 1)) * 2 - 1;
      g.setTransform(dpr, 0, 0, dpr, i * this.fw, 0);
      g.save();
      g.beginPath();
      g.rect(0, 0, this.fw / dpr, this.fh / dpr);
      g.clip();
      drawDancer(g, s * 0.65, s * 1.64, s, look, { t: Math.asin(b) / Math.PI, prop, still: true });
      g.restore();
    }
  }
  draw(g, x, y, t, flip) {
    const i = Math.round(((Math.sin(t * Math.PI) + 1) / 2) * (FRAMES - 1));
    const w = this.fw / this.k;
    const h = this.fh / this.k;
    if (flip) {
      g.save();
      g.translate(x, 0);
      g.scale(-1, 1);
      g.translate(-x, 0);
    }
    g.drawImage(this.cv, i * this.fw, 0, this.fw, this.fh, x - this.s * 0.65, y - this.s * 1.64, w, h);
    if (flip) g.restore();
  }
}

function armsFor(pose, beat, w) {
  const sx = 0.27 * w;
  if (pose === 'up') {
    return [
      [[-sx, -0.46], [-sx - 0.2, -0.7], [-0.24, -1.08 - beat * 0.04]],
      [[sx, -0.46], [sx + 0.2, -0.7], [0.24, -1.08 + beat * 0.04]],
    ];
  }
  if (pose === 'fly') {
    return [
      [[-sx, -0.48], [-sx - 0.2, -0.58], [-sx - 0.3, -0.86]],
      [[sx, -0.48], [sx + 0.2, -0.58], [sx + 0.3, -0.86]],
    ];
  }
  if (pose === 'sit') {
    return [
      [[-sx, -0.42], [-sx - 0.08, -0.28], [-0.14, -0.2]],
      [[sx, -0.42], [sx + 0.08, -0.28], [0.14, -0.2]],
    ];
  }
  if (pose === 'talk') {
    return [
      [[-sx, -0.44], [-sx - 0.13, -0.32], [-sx - 0.06, -0.2]],
      [[sx, -0.44], [sx + 0.2, -0.46], [sx + 0.16, -0.66 - beat * 0.05]],
    ];
  }
  // 阿波おどりふう。手は頭より高く、交互に前へ
  return [
    [[-sx, -0.46], [-sx - 0.22, -0.62], [-0.2 - beat * 0.09, -1.02 - beat * 0.07]],
    [[sx, -0.46], [sx + 0.22, -0.62], [0.2 - beat * 0.09, -1.02 + beat * 0.07]],
  ];
}

function drawFace(g, look, face, t) {
  const gap = look.gap || 0.13;
  const y = -0.68;
  g.lineWidth = 0.035;
  g.strokeStyle = INK;
  // ほっぺ
  g.fillStyle = 'rgba(255,110,120,.5)';
  el(g, -gap - 0.07, y + 0.07, 0.05, 0.035);
  g.fill();
  el(g, gap + 0.07, y + 0.07, 0.05, 0.035);
  g.fill();
  const blink = t >= 0 && (t * 0.37 + (look.gap || 0) * 40) % 5 < 0.14;
  for (const d of [-1, 1]) {
    const ex = d * gap;
    if (face === 'joy' || (face === 'calm' && look.eye === 3)) {
      g.beginPath();
      g.arc(ex, y + 0.02, 0.045, Math.PI, 0);
      g.stroke();
    } else if (face === 'sleep' || blink) {
      g.beginPath();
      g.moveTo(ex - 0.045, y);
      g.lineTo(ex + 0.045, y);
      g.stroke();
    } else if (face === 'wow') {
      el(g, ex, y, 0.07);
      paint(g, '#fff');
      el(g, ex, y, 0.026);
      paint(g, INK, null);
    } else if (look.eye === 1) {
      el(g, ex, y, 0.055);
      paint(g, '#fff');
      el(g, ex + 0.015, y + 0.012, 0.024);
      paint(g, INK, null);
    } else {
      el(g, ex, y, look.eye === 2 ? 0.024 : 0.034);
      paint(g, INK, null);
    }
  }
  const my = y + 0.1;
  if (face === 'wow') {
    el(g, 0, my + 0.035, 0.055, 0.07);
    paint(g, '#8f1d2c');
  } else if (face === 'joy' || look.mouth === 1) {
    g.beginPath();
    g.arc(0, my - 0.01, 0.075, 0.05, Math.PI - 0.05);
    g.closePath();
    paint(g, '#c9283a');
  } else if (look.mouth === 2) {
    el(g, 0, my + 0.02, 0.03, 0.038);
    paint(g, '#8f1d2c', null);
  } else if (look.mouth === 3) {
    g.beginPath();
    g.moveTo(-0.06, my);
    g.quadraticCurveTo(-0.03, my + 0.045, 0, my);
    g.quadraticCurveTo(0.03, my + 0.045, 0.06, my);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(-0.05, my + 0.01);
    g.lineTo(0.05, my + 0.01);
    g.stroke();
  }
}

function drawHat(g, look, W) {
  g.lineWidth = 0.045;
  g.strokeStyle = INK;
  if (look.hat === 'hachimaki') {
    g.beginPath();
    g.moveTo(-W * 0.93, -0.8);
    g.quadraticCurveTo(0, -0.88, W * 0.93, -0.8);
    g.lineTo(W * 0.84, -0.87);
    g.quadraticCurveTo(0, -0.965, -W * 0.84, -0.87);
    g.closePath();
    paint(g, '#fff');
    poly(g, [[W * 0.86, -0.85], [W * 1.4, -0.98], [W * 1.24, -0.82], [W * 1.5, -0.74]]);
    paint(g, '#fff');
    el(g, 0, -0.885, 0.035);
    paint(g, C.red, null);
  } else if (look.hat === 'towel') {
    // ほっかむり
    g.beginPath();
    g.moveTo(-W * 1.12, -0.62);
    g.quadraticCurveTo(-W * 1.08, -1, 0, -1.01);
    g.quadraticCurveTo(W * 1.08, -1, W * 1.12, -0.62);
    g.quadraticCurveTo(W * 0.62, -0.86, 0, -0.84);
    g.quadraticCurveTo(-W * 0.62, -0.86, -W * 1.12, -0.62);
    g.closePath();
    paint(g, '#fff');
    g.save();
    g.clip();
    for (const [px, py] of [[-0.18, -0.82], [-0.08, -0.93], [0.06, -0.9], [0.19, -0.84], [-0.27, -0.72], [0.28, -0.72]]) {
      el(g, px, py, 0.028);
      paint(g, C.indigo, null);
    }
    g.restore();
    poly(g, [[-0.02, -0.5], [-0.12, -0.43], [-0.1, -0.54]]);
    paint(g, '#fff');
    poly(g, [[0.02, -0.5], [0.12, -0.43], [0.1, -0.54]]);
    paint(g, '#fff');
  } else if (look.hat === 'kasa') {
    // 編み笠
    g.beginPath();
    g.moveTo(-W * 1.45, -0.74);
    g.quadraticCurveTo(-W * 0.6, -1.2, 0, -1.22);
    g.quadraticCurveTo(W * 0.6, -1.2, W * 1.45, -0.74);
    g.quadraticCurveTo(0, -0.95, -W * 1.45, -0.74);
    g.closePath();
    paint(g, '#f2c879');
    g.lineWidth = 0.02;
    for (const k of [-0.6, -0.2, 0.2, 0.6]) line(g, [[0, -1.2], [W * 1.4 * k, -0.87 + Math.abs(k) * 0.05]], 'rgba(20,32,92,.5)');
  }
  g.lineWidth = 0.035;
  g.strokeStyle = INK;
  const y = -0.68;
  const gap = look.gap || 0.13;
  switch (look.acc) {
    case 'glasses':
      el(g, -gap, y, 0.085);
      paint(g, null);
      el(g, gap, y, 0.085);
      paint(g, null);
      line(g, [[-gap + 0.085, y], [gap - 0.085, y]], INK);
      break;
    case 'stache':
      g.beginPath();
      g.moveTo(0, y + 0.07);
      g.quadraticCurveTo(-0.07, y + 0.03, -0.15, y + 0.12);
      g.quadraticCurveTo(-0.07, y + 0.12, 0, y + 0.095);
      g.quadraticCurveTo(0.07, y + 0.12, 0.15, y + 0.12);
      g.quadraticCurveTo(0.07, y + 0.03, 0, y + 0.07);
      paint(g, INK);
      break;
    case 'antenna':
      for (const d of [-1, 1]) {
        line(g, [[d * 0.08, -0.93], [d * 0.16, -1.14]], INK);
        el(g, d * 0.16, -1.16, 0.05);
        paint(g, C.red);
      }
      break;
    case 'halo':
      el(g, 0, -1.1, 0.2, 0.055);
      g.lineWidth = 0.09;
      g.stroke();
      g.strokeStyle = C.yellow;
      g.lineWidth = 0.045;
      g.stroke();
      // 白いひげ
      g.strokeStyle = INK;
      g.lineWidth = 0.035;
      g.beginPath();
      g.moveTo(-0.13, -0.56);
      g.quadraticCurveTo(-0.1, -0.3, 0, -0.26);
      g.quadraticCurveTo(0.1, -0.3, 0.13, -0.56);
      g.quadraticCurveTo(0, -0.48, -0.13, -0.56);
      paint(g, '#fff');
      break;
    case 'ears':
      for (const d of [-1, 1]) {
        poly(g, [[d * 0.08, -0.92], [d * 0.2, -1.1], [d * 0.27, -0.8]]);
        paint(g, look.skin);
        line(g, [[d * 0.2, y + 0.06], [d * 0.36, y + 0.03]], INK);
        line(g, [[d * 0.2, y + 0.1], [d * 0.36, y + 0.12]], INK);
      }
      break;
    case 'dog':
      for (const d of [-1, 1]) {
        el(g, d * 0.29, -0.74, 0.085, 0.17, d * -0.25);
        paint(g, '#8a5a30');
      }
      el(g, 0, y + 0.055, 0.045, 0.034);
      paint(g, INK, null);
      break;
    case 'bun':
      el(g, 0, -1, 0.12);
      paint(g, '#d9d9e3');
      g.beginPath();
      g.moveTo(-W * 0.93, -0.76);
      g.quadraticCurveTo(-W * 0.5, -0.99, 0, -0.99);
      g.quadraticCurveTo(W * 0.5, -0.99, W * 0.93, -0.76);
      g.quadraticCurveTo(0, -0.93, -W * 0.93, -0.76);
      paint(g, '#d9d9e3');
      break;
    case 'helmet':
      g.beginPath();
      g.moveTo(-W * 1.05, -0.78);
      g.quadraticCurveTo(-W * 0.95, -1.08, 0, -1.08);
      g.quadraticCurveTo(W * 0.95, -1.08, W * 1.05, -0.78);
      g.closePath();
      paint(g, C.yellow);
      line(g, [[-W * 1.3, -0.78], [W * 1.3, -0.78]], INK, 0.06);
      break;
    case 'beak':
      poly(g, [[-0.07, y + 0.04], [0.07, y + 0.04], [0, y + 0.17]]);
      paint(g, '#ff8a1f');
      break;
    default:
  }
}

// ---- 景色 ---------------------------------------------------------------
export function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = (sh) => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * k);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

export function skyFor(hour) {
  if (hour >= 5 && hour < 16) return { sky: '#ffd21f', far: '#8fd0c0', hill: '#1f9bb5', cloud: '#ffffff', ground: '#f3a21b', night: 0 };
  if (hour >= 16 && hour < 19) return { sky: '#ff9d4d', far: '#d9617a', hill: '#7c3a78', cloud: '#ffd9b8', ground: '#e07b2a', night: 0.35 };
  return { sky: '#1b3a9c', far: '#22308a', hill: '#14205c', cloud: '#3f62c4', ground: '#c96a1e', night: 1 };
}

export function drawCloud(g, x, y, s, color) {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x - s, y - s * 0.16, s * 2, s * 0.34, s * 0.17);
  g.fill();
  g.beginPath();
  g.roundRect(x - s * 0.55, y - s * 0.4, s * 1.2, s * 0.4, s * 0.2);
  g.fill();
}

// 提灯。ひとつに一文字
export function drawLantern(g, x, y, s, ch, color, sway, font) {
  g.save();
  g.translate(x, y);
  g.rotate(sway);
  g.lineWidth = s * 0.05;
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, s * 0.16);
  g.stroke();
  rr(g, -s * 0.24, s * 0.13, s * 0.48, s * 0.12, s * 0.03);
  paint(g, INK);
  el(g, 0, s * 0.68, s * 0.45, s * 0.48);
  paint(g, color);
  rr(g, -s * 0.2, s * 1.11, s * 0.4, s * 0.1, s * 0.03);
  paint(g, INK);
  g.fillStyle = color === C.red ? '#fff' : C.red;
  g.font = `${s * 0.6}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, 0, s * 0.7);
  g.restore();
}

// 胴上げで通りすぎる目印
export function drawLandmark(g, id, x, y, s, t = 0) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineWidth = 0.03;
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = INK;
  const person = (px, py, ps, look, o) => {
    g.save();
    drawDancer(g, px, py, ps, look, { t, pose: 'talk', ...o });
    g.restore();
    g.lineWidth = 0.03;
    g.strokeStyle = INK;
  };
  const base = { eye: 0, mouth: 1, w: 1, gap: 0.13, obi: C.red, hat: 'none', acc: 'none', skin: '#ffe3cc', robe: '#8a6fb0' };
  switch (id) {
    case 'granny':
      rr(g, -0.5, -0.5, 1, 1, 0.03);
      paint(g, '#fff');
      g.save();
      rr(g, -0.42, -0.42, 0.84, 0.8, 0.02);
      paint(g, '#ffe9a8');
      g.clip();
      person(0, 0.62, 0.95, { ...base, acc: 'bun', eye: 3 });
      g.restore();
      rr(g, -0.56, 0.42, 1.12, 0.1, 0.02);
      paint(g, '#a8643a');
      break;
    case 'crow':
      line(g, [[-2, 0.2], [2, 0.12]], INK, 0.025);
      line(g, [[-2, 0.34], [2, 0.26]], INK, 0.025);
      g.lineWidth = 0.03;
      el(g, 0, 0, 0.26, 0.2, 0.2);
      paint(g, INK);
      el(g, -0.2, -0.18, 0.14);
      paint(g, INK);
      poly(g, [[-0.32, -0.22], [-0.52, -0.15], [-0.32, -0.12]]);
      paint(g, '#ff8a1f');
      el(g, -0.22, -0.2, 0.04);
      paint(g, '#fff', null);
      poly(g, [[0.2, 0], [0.46, 0.12], [0.18, 0.12]]);
      paint(g, INK);
      break;
    case 'laundry':
      rr(g, -0.7, 0.1, 1.4, 0.42, 0.03);
      paint(g, '#fff');
      for (let i = -5; i <= 5; i++) line(g, [[i * 0.12, 0.14], [i * 0.12, 0.48]], INK);
      line(g, [[-0.7, -0.42], [0.7, -0.42]], INK, 0.03);
      drawProp(g, 'shirt', -0.36, -0.2, 0.5, Math.sin(t * 2) * 0.12);
      drawProp(g, 'sock', 0.06, -0.24, 0.36, Math.sin(t * 2 + 1) * 0.15);
      drawProp(g, 'shirt', 0.42, -0.2, 0.44, Math.sin(t * 2 + 2) * 0.12);
      break;
    case 'tower':
      poly(g, [[-0.42, 0.7], [-0.12, -0.2], [0.12, -0.2], [0.42, 0.7], [0.24, 0.7], [0, 0.34], [-0.24, 0.7]]);
      paint(g, '#c3cbdc');
      for (const k of [0.02, 0.22, 0.42]) line(g, [[-0.17 - k * 0.32, k], [0.17 + k * 0.32, k]], INK);
      rr(g, -0.28, -0.42, 0.56, 0.24, 0.05);
      paint(g, C.white);
      rr(g, -0.14, -0.6, 0.28, 0.18, 0.04);
      paint(g, C.red);
      line(g, [[0, -0.6], [0, -0.86]], INK, 0.04);
      eyes(g, 0, -0.31, 0.09);
      break;
    case 'hill':
      g.beginPath();
      g.moveTo(-1.5, 0.6);
      g.quadraticCurveTo(-0.7, -0.25, 0, -0.25);
      g.quadraticCurveTo(0.7, -0.25, 1.5, 0.6);
      g.closePath();
      paint(g, '#2f8f4e');
      line(g, [[-1.4, 0.3], [0.1, -0.42]], INK, 0.02);
      g.lineWidth = 0.03;
      rr(g, -0.82 + ((t * 0.1) % 0.5), -0.02 - ((t * 0.1) % 0.5) * 0.48, 0.32, 0.22, 0.05);
      paint(g, C.red);
      line(g, [[0.1, -0.24], [0.1, -0.44]], INK, 0.04);
      eyes(g, 0.28, 0.1, 0.12);
      break;
    case 'skytree':
      poly(g, [[-0.22, 0.9], [-0.07, -0.3], [0.07, -0.3], [0.22, 0.9]]);
      paint(g, '#dfe9f5');
      for (let k = 0; k < 5; k++) line(g, [[-0.08 - k * 0.026, -0.1 + k * 0.2], [0.08 + k * 0.026, -0.1 + k * 0.2 + 0.09]], INK, 0.02);
      g.lineWidth = 0.03;
      rr(g, -0.24, 0.06, 0.48, 0.2, 0.06);
      paint(g, '#fff');
      rr(g, -0.15, -0.34, 0.3, 0.14, 0.05);
      paint(g, '#fff');
      line(g, [[0, -0.34], [0, -0.9]], INK, 0.05);
      eyes(g, 0, 0.15, 0.1, 'sad');
      break;
    case 'fuji':
      poly(g, [[-1.3, 0.6], [-0.28, -0.42], [0.28, -0.42], [1.3, 0.6]]);
      paint(g, C.indigo);
      poly(g, [[-0.28, -0.42], [0.28, -0.42], [0.62, -0.08], [0.4, -0.12], [0.24, 0.06], [0, -0.1], [-0.24, 0.06], [-0.4, -0.12], [-0.62, -0.08]]);
      paint(g, '#fff');
      eyes(g, 0, 0.26, 0.16);
      break;
    case 'plane':
      poly(g, [[0.5, -0.1], [0.78, -0.46], [0.88, -0.46], [0.78, -0.02]]);
      paint(g, C.red);
      g.beginPath();
      g.moveTo(-0.85, 0.02);
      g.quadraticCurveTo(-0.8, -0.2, -0.5, -0.2);
      g.lineTo(0.7, -0.14);
      g.quadraticCurveTo(0.86, -0.04, 0.7, 0.08);
      g.lineTo(-0.5, 0.18);
      g.quadraticCurveTo(-0.82, 0.18, -0.85, 0.02);
      paint(g, '#fff');
      for (let i = 0; i < 6; i++) {
        el(g, -0.4 + i * 0.17, -0.05, 0.045);
        paint(g, i === 2 ? C.yellow : '#5cc8ea');
      }
      poly(g, [[-0.1, 0.1], [0.18, 0.1], [0.4, 0.5], [0.26, 0.5]]);
      paint(g, '#dfe6f2');
      break;
    case 'iss':
      for (const d of [-1, 1]) {
        rr(g, d > 0 ? 0.32 : -0.92, -0.36, 0.6, 0.3, 0.01);
        paint(g, C.indigo, '#fff');
        rr(g, d > 0 ? 0.32 : -0.92, 0.06, 0.6, 0.3, 0.01);
        paint(g, C.indigo, '#fff');
      }
      line(g, [[-0.9, 0], [0.9, 0]], '#fff', 0.05);
      g.lineWidth = 0.03;
      rr(g, -0.26, -0.16, 0.52, 0.32, 0.1);
      paint(g, '#fff');
      eyes(g, 0, 0, 0.1, 'wow');
      break;
    case 'moon':
      el(g, 0, 0.1, 0.62);
      paint(g, '#ffe9a8');
      for (const [cx, cy, cr] of [[-0.34, 0.3, 0.1], [0.3, 0.4, 0.13], [0.4, -0.05, 0.07]]) {
        el(g, cx, cy, cr);
        paint(g, '#f1cf73', null);
      }
      person(-0.1, 0.22, 0.6, { ...base, skin: '#fff', robe: C.pink, eye: 0 }, { pose: 'up' });
      for (const d of [-1, 1]) {
        el(g, -0.1 + d * 0.06, -0.43, 0.035, 0.12, d * 0.15);
        paint(g, '#fff');
      }
      rr(g, 0.16, 0.02, 0.24, 0.22, 0.03);
      paint(g, '#c98645');
      break;
    case 'mars':
      el(g, 0, 0.14, 0.6);
      paint(g, '#e2653a');
      el(g, -0.26, 0.36, 0.14, 0.09);
      paint(g, '#c24a26', null);
      person(0.08, 0.1, 0.6, { ...base, skin: '#a8e08a', robe: '#c9d2ff', acc: 'antenna', eye: 1 });
      break;
    case 'saturn':
      el(g, 0, 0, 0.44);
      paint(g, '#f2c879');
      g.lineWidth = 0.09;
      g.beginPath();
      g.ellipse(0, 0.02, 0.86, 0.2, -0.2, -0.16, Math.PI + 0.16);
      g.strokeStyle = INK;
      g.stroke();
      g.lineWidth = 0.055;
      g.strokeStyle = C.pink;
      g.stroke();
      g.strokeStyle = INK;
      eyes(g, 0, -0.14, 0.13);
      break;
    case 'star':
      drawProp(g, 'star', 0, 0, 1 + Math.sin(t * 3) * 0.05, t * 0.1);
      eyes(g, 0, 0.02, 0.12);
      break;
    case 'galaxy':
      g.save();
      g.scale(1, 0.55);
      g.rotate(t * 0.15);
      for (let i = 0; i < 90; i++) {
        const a = i * 0.062;
        const r = 0.08 + i * 0.0088;
        const m = i % 2 ? Math.PI : 0;
        el(g, Math.cos(a + m) * r, Math.sin(a + m) * r, 0.045 - i * 0.0002);
        g.fillStyle = i % 5 ? '#cfe6ff' : C.pink;
        g.fill();
      }
      g.restore();
      el(g, 0, 0, 0.17, 0.12);
      g.fillStyle = '#fff6cc';
      g.fill();
      eyes(g, 0, 0, 0.07);
      break;
    case 'edge':
      for (let i = -8; i <= 8; i++) {
        poly(g, [[i * 0.24, 0.52], [i * 0.24 + 0.12, 0.52], [i * 0.24 + 0.24, 0.34], [i * 0.24 + 0.12, 0.34]]);
        g.fillStyle = i % 2 ? C.yellow : INK;
        g.fill();
      }
      line(g, [[0, 0.34], [0, -0.1]], '#fff', 0.07);
      g.lineWidth = 0.03;
      g.strokeStyle = INK;
      rr(g, -0.62, -0.44, 1.24, 0.42, 0.05);
      paint(g, '#fff');
      label(g, '宇宙のはし', 0, -0.22, 0.2);
      break;
    case 'god':
      drawCloud(g, 0, 0.5, 0.95, '#fff');
      person(0, 0.46, 0.95, { ...base, skin: '#fff1d6', robe: '#fff', obi: C.yellow, acc: 'halo' }, { face: 'sleep' });
      drawProp(g, 'zzz', 0.52, -0.5, 0.42);
      break;
    case 'outside':
      rr(g, -0.72, -0.42, 1.44, 0.5, 0.04);
      paint(g, C.yellow);
      label(g, 'まだ作ってません', 0, -0.16, 0.16);
      for (const d of [-0.5, 0.5]) line(g, [[d, 0.08], [d, 0.6]], INK, 0.05);
      person(0, 0.62, 0.5, { ...base, acc: 'helmet', robe: C.teal }, { pose: 'sit', face: 'sleep' });
      break;
    default:
  }
  g.restore();
}

function label(g, text, x, y, size) {
  g.save();
  g.translate(x, y);
  g.scale(0.01, 0.01); // 小さすぎる font-size を避ける
  g.fillStyle = INK;
  g.font = `${size * 100}px "Dela Gothic One", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 0, 0);
  g.restore();
}

function eyes(g, x, y, gap, mood) {
  for (const d of [-1, 1]) {
    el(g, x + d * gap, y, gap * 0.42);
    paint(g, '#fff', null);
    el(g, x + d * gap, y + gap * 0.06, gap * (mood === 'wow' ? 0.16 : 0.26));
    paint(g, '#101436', null);
  }
  g.lineWidth = gap * 0.18;
  g.strokeStyle = '#101436';
  g.beginPath();
  if (mood === 'sad') g.arc(x, y + gap * 0.95, gap * 0.34, Math.PI, 0);
  else if (mood === 'wow') g.ellipse(x, y + gap * 0.75, gap * 0.16, gap * 0.22, 0, 0, TAU);
  else g.arc(x, y + gap * 0.5, gap * 0.34, 0, Math.PI);
  g.stroke();
}

// ---- 紙吹雪 ---------------------------------------------------------------
export class Confetti {
  constructor() {
    this.bits = [];
  }
  burst(x, y, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = (120 + Math.random() * 420) * power;
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 260 * power,
        r: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 12,
        s: 5 + Math.random() * 7,
        c: [C.red, C.yellow, C.teal, C.white, C.pink, C.indigo][i % 6],
        life: 2.6 + Math.random(),
      });
    }
    if (this.bits.length > 320) this.bits.splice(0, this.bits.length - 320);
  }
  draw(g, dt, h) {
    for (const b of this.bits) {
      b.vy += 620 * dt;
      b.vx *= 1 - 1.4 * dt;
      b.vy *= 1 - 1.4 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      b.life -= dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.r);
      g.scale(1, Math.cos(b.r * 1.7));
      g.fillStyle = b.c;
      g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66);
      g.restore();
    }
    this.bits = this.bits.filter((b) => b.life > 0 && b.y < h + 40);
  }
}
