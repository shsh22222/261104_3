// 号外を一枚の絵にする。1080×1500。
import { C, HERO, INK, drawDancer, drawLandmark, drawProp, lookOf } from './draw.js';
import { LANDMARKS, TOP, landmarkAt } from './altitude.js';
import { honor, tossReport } from './news.js';
import { drawVertical, forVertical, wrap } from './tategaki.js';
import { rng } from './rand.js';

export const W = 1080;
export const H = 1500;
const GO = { family: '"Dela Gothic One", "Hiragino Kaku Gothic StdN", sans-serif' };
const MIN = { family: '"Shippori Mincho B1", "Hiragino Mincho ProN", "Yu Mincho", serif', weight: 600 };
const BOLD = { ...MIN, weight: 800 };
const RED = '#d8240f';
const INKK = '#17181f';

const WEEK = [...'日月火水木金土'];

export function dateLine(at) {
  const d = new Date(at);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
}

export function articleText(m) {
  const talk = m.art.reacts.slice(0, 2).map((r) => `${r.title}は「${r.line.replace(/「/g, '『').replace(/」/g, '』')}」と話している。`);
  return [m.art.lead, m.art.body, tossReport(m), ...talk];
}

// 描く前に、使う文字のフォントを取り寄せる（電波がなければ、端末の字で刷る）
export async function loadFonts(m) {
  const text = `号外えらいこっちゃ新聞編集後記${m.art.head}${m.art.sub}${m.deed}${honor(m.name)}${articleText(m).join('')}${m.art.note}${m.art.ad.label}${m.art.ad.text}〇一二三四五六七八九十年月日定価拍手回宇宙のはしまだ作ってません第号発行所`;
  if (!document.fonts?.load) return;
  const all = Promise.all([
    document.fonts.load(`40px ${GO.family}`, text),
    document.fonts.load(`600 40px ${MIN.family}`, text),
    document.fonts.load(`800 40px ${MIN.family}`, text),
  ]).catch(() => {});
  await Promise.race([all, new Promise((ok) => setTimeout(ok, 4000))]);
}

function fit(g, text, max, size, font) {
  let s = size;
  do {
    g.font = `${font.weight || 400} ${s}px ${font.family}`;
    if (g.measureText(text).width <= max) break;
    s -= 2;
  } while (s > 20);
  return s;
}

export function drawPaper(cv, m, no) {
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const r = rng(m.seed ^ 0x5eed);
  g.fillStyle = '#f3f2ee';
  g.fillRect(0, 0, W, H);
  // 紙の繊維
  g.fillStyle = 'rgba(60,60,70,.05)';
  for (let i = 0; i < 1400; i++) g.fillRect(r.next() * W, r.next() * H, 1 + r.next() * 3, 1);
  g.strokeStyle = INKK;
  g.lineWidth = 4;
  g.strokeRect(24, 24, W - 48, H - 48);
  g.lineWidth = 1.5;
  g.strokeRect(32, 32, W - 64, H - 64);

  // 題字
  g.fillStyle = RED;
  g.fillRect(848, 50, 182, 372);
  g.fillStyle = '#fff';
  drawVertical(g, ['号外'], 1018, 66, 158, 160, GO, 1.06);
  g.fillStyle = INKK;
  g.lineWidth = 3;
  g.strokeRect(848, 436, 182, 396);
  drawVertical(g, ['えらいこっちゃ新聞'], 1016, 452, 40, 50, GO, 1.02);
  drawVertical(g, [forVertical(dateLine(m.at)), forVertical(`第${no}号　定価 拍手一回`)], 950, 454, 22, 38, BOLD, 1.02);

  // 大見出し（白抜き・網かけ）
  g.fillStyle = INKK;
  g.fillRect(50, 50, 782, 236);
  g.fillStyle = 'rgba(255,255,255,.13)';
  for (let y = 0; y < 236; y += 11) for (let x = (y / 11) % 2 ? 6 : 0; x < 782; x += 12) g.fillRect(50 + x, 50 + y, 4, 4);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const head = m.art.head;
  let rows = [head];
  const cut = head.search(/[、」]/);
  if (cut > 0 && cut < [...head].length - 2 && [...head].length > 9) rows = [head.slice(0, cut + 1).replace(/、$/, ''), head.slice(cut + 1)];
  else if ([...head].length > 11) {
    const k = Math.ceil([...head].length / 2);
    rows = [[...head].slice(0, k).join(''), [...head].slice(k).join('')];
  }
  const hs = Math.min(...rows.map((t) => fit(g, t, 730, rows.length > 1 ? 96 : 124, GO)));
  g.font = `${hs}px ${GO.family}`;
  rows.forEach((t, i) => g.fillText(t, 441, 168 + (i - (rows.length - 1) / 2) * hs * 1.12 + 4));

  // 写真
  drawPhoto(g, m, 50, 304, 548, 470);
  g.fillStyle = INKK;
  g.font = `800 25px ${MIN.family}`;
  g.textAlign = 'left';
  const cap = `胴上げで${m.landmark}${m.p >= TOP - 0.05 ? 'まで飛んだ' : 'を越える'}${honor(m.name)}`;
  const cs = fit(g, cap, 548, 25, BOLD);
  g.font = `800 ${cs}px ${MIN.family}`;
  g.fillText(cap, 50, 794);
  g.fillText(`（高さ ${m.altitude}）`, 42, 824);

  // 縦の見出し
  g.fillStyle = INKK;
  const deed = wrap(forVertical(`「${m.deed}」`), 11);
  const ds = deed.length > 2 ? 36 : 44;
  const dl = wrap(forVertical(`「${m.deed}」`), Math.floor(520 / (ds * 1.04)));
  drawVertical(g, dl, 822, 308, ds, ds * 1.2, GO);
  g.fillStyle = RED;
  const used = dl.length * ds * 1.2;
  const sub = forVertical(m.art.sub);
  const ss = Math.min(50, Math.floor(500 / ([...sub].length * 1.04)));
  if (822 - used - ss > 612) drawVertical(g, [sub], 822 - used - 14, 316, ss, ss * 1.2, GO);

  // 本文
  g.fillStyle = INKK;
  g.fillRect(50, 850, 980, 3);
  const size = 28;
  const tight = 42.5;
  const perCol = 11;
  let cols = [];
  for (const p of articleText(m)) cols.push(...wrap(`　${forVertical(p)}`, perCol));
  const maxCols = Math.floor(980 / tight);
  if (cols.length > maxCols) {
    cols = cols.slice(0, maxCols);
    const last = [...cols[maxCols - 1]].slice(0, perCol - 4).join('');
    cols[maxCols - 1] = `${last}（続く）`;
  }
  const gap = cols.length >= 18 ? 980 / cols.length : 46; // 段が足りなければ行間で埋め、大きく余れば判子を押す
  drawVertical(g, cols, 1030 - (gap - size) / 2, 872, size, gap, MIN, 1.06);
  // 余った左側には、大きなはんこ
  const left = 1030 - cols.length * gap;
  if (left - 50 > 120) {
    const cx = (50 + left) / 2;
    g.save();
    g.translate(cx, 1036);
    g.rotate(-0.16);
    g.strokeStyle = g.fillStyle = RED;
    g.lineWidth = 9;
    const R = Math.min(104, (left - 60) / 2);
    g.beginPath();
    g.arc(0, 0, R, 0, 7);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, R - 13, 0, 7);
    g.stroke();
    g.textAlign = 'center';
    g.font = `${R * 0.56}px ${GO.family}`;
    g.fillText('えら', 0, -R * 0.29);
    g.fillText('すぎ', 0, R * 0.32);
    g.restore();
  }
  g.fillStyle = INKK;
  g.fillRect(50, 1222, 980, 3);

  // 下の段
  const box = (x, w, label, text, color) => {
    g.fillStyle = color;
    g.fillRect(x, 1244, w, 46);
    g.fillStyle = '#fff';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `26px ${GO.family}`;
    g.fillText(label, x + 18, 1268);
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.strokeRect(x, 1244, w, 206);
    g.fillStyle = INKK;
    let fs = 31;
    let ls;
    do {
      ls = wrap(text, Math.floor((w - 40) / fs));
      fs -= 1;
    } while (ls.length * (fs + 1) * 1.4 > 146 && fs > 18);
    fs += 1;
    g.font = `800 ${fs}px ${MIN.family}`;
    ls.forEach((t, i) => g.fillText(t, x + 20, 1370 + (i - (ls.length - 1) / 2) * fs * 1.4));
  };
  box(50, 478, m.art.ad.label, m.art.ad.text, INKK);
  box(544, 486, '編集後記', m.art.note, RED);
  return cv;
}

function drawPhoto(g, m, x, y, w, h) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const L = landmarkAt(m.p);
  const i = LANDMARKS.indexOf(L);
  const space = i >= 9 && i <= 15;
  g.fillStyle = i >= 17 ? '#ffffff' : i === 16 ? '#bfe6ff' : space ? '#0b1550' : i >= 4 ? '#7fd6e8' : C.yellow;
  g.fillRect(x, y, w, h);
  const r = rng(m.seed);
  if (space) {
    g.fillStyle = '#fff';
    for (let k = 0; k < 70; k++) g.fillRect(x + r.next() * w, y + r.next() * h, 3, 3);
  } else {
    // 集中線
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * Math.PI * 2 + r.next() * 0.1;
      g.beginPath();
      g.moveTo(x + w * 0.6 + Math.cos(a) * 190, y + h * 0.52 + Math.sin(a) * 190);
      g.lineTo(x + w * 0.6 + Math.cos(a) * 800, y + h * 0.52 + Math.sin(a) * 800);
      g.lineTo(x + w * 0.6 + Math.cos(a + 0.07) * 800, y + h * 0.52 + Math.sin(a + 0.07) * 800);
      g.fill();
    }
  }
  if (i > 0) drawLandmark(g, L.id, x + w * 0.27, y + h * 0.36, 210, 0.6);
  for (let k = 0; k < 6; k++) {
    drawDancer(g, x + (k + 0.5) * (w / 6), y + h * 1.14 + (k % 2) * 16, 150, lookOf(r), { t: k * 0.4, pose: 'up', face: 'joy' });
  }
  drawDancer(g, x + w * 0.66, y + h * 0.78, 270, HERO, { t: 0.3, pose: 'fly', rot: 0.2, face: 'wow' });
  drawProp(g, m.prop, x + w * 0.86, y + h * 0.2, 118, 0.25);
  g.fillStyle = INK;
  for (let k = 0; k < 46; k++) {
    g.save();
    g.translate(x + r.next() * w, y + r.next() * h);
    g.rotate(r.next() * 6);
    g.fillStyle = [C.red, C.yellow, C.teal, '#fff', C.pink][k % 5];
    g.fillRect(-7, -4, 14, 8);
    g.restore();
  }
  g.restore();
  g.strokeStyle = INKK;
  g.lineWidth = 4;
  g.strokeRect(x, y, w, h);
}
