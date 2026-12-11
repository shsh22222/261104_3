// 湯札（ゆふだ）: 作品を、季節の湯の色をまとった一枚の絵にする（1080×1350 の PNG）。
// 持ち出すのは作品だけ。数字や名前は入れない。

import { bathFor } from './lib/baths.js';
import { excerpt } from './lib/works.js';

export const CARD_W = 1080;
export const CARD_H = 1350;

const SERIF = '"Zen Old Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif';
const SANS = '"Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif';
// 行頭に来てはいけない文字（かんたんな禁則）
const NO_START = '、。，．,.」』）)】〕！？!?ー〜…・ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ';

/** 1文字ずつ測って折り返す。maxLines を超えたら最後に「…」。 */
export function wrapText(ctx, text, width, maxLines) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let cur = '';
    for (const ch of para) {
      if (ctx.measureText(cur + ch).width > width && cur && !NO_START.includes(ch)) {
        lines.push(cur);
        cur = ch;
      } else cur += ch;
    }
    lines.push(cur);
  }
  const out = lines.filter((l, i) => l || (i > 0 && lines[i - 1]));
  if (out.length > maxLines) {
    const cut = out.slice(0, maxLines);
    let last = cut[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > width) last = [...last].slice(0, -1).join('');
    cut[maxLines - 1] = last + '…';
    return cut;
  }
  return out;
}

function rgbaOf(water, alpha) {
  const m = /rgba?\(([^)]+)\)/.exec(water || '');
  if (!m) return `rgba(232, 198, 84, ${alpha})`;
  const [r, g, b] = m[1].split(',').map((x) => parseFloat(x));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

async function fontsReady() {
  try {
    await Promise.race([
      Promise.all([document.fonts?.load(`600 72px ${SERIF}`), document.fonts?.load(`400 36px ${SANS}`)]),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
  } catch {
    /* フォントが来なくても、手元の書体で描く */
  }
}

/** 作品から、湯札に載せる文を選ぶ。 */
export function cardContent(work) {
  const isScore = (work.kind === 'song' || work.kind === 'tune') && work.score;
  const kind = { story: '掌編', poem: '詩', song: '歌', tune: '湯の花の旋律' }[work.kind] || '作品';
  const seed = work.source?.[0];
  let body = '';
  let showSeed = !!seed;
  if (isScore && work.score.lyrics?.length) body = work.score.lyrics.slice(0, 6).join('\n');
  else if (isScore) {
    body = seed ? `「${seed.text}」` : '';
    showSeed = false; // 湯の花の言葉そのものが本文
  } else if (work.kind === 'poem') body = String(work.body || '').split('\n').slice(0, 9).join('\n');
  else body = excerpt(String(work.body || '').replace(/\n+/g, ''), 170);
  return { kind, title: work.title || '無題', body, seed: showSeed ? excerpt(seed.text, 30) : '', color: seed?.color || '#e8c654', notes: isScore ? work.score.melody : null };
}

/**
 * @param {object} work
 * @returns {Promise<Blob|null>}
 */
export async function renderCard(work, { date = new Date(work.t || Date.now()) } = {}) {
  await fontsReady();
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const bath = bathFor(date);
  const content = cardContent(work);

  // 夜の藍の地
  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, '#0d1620');
  bg.addColorStop(1, '#152637');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 湯の面（季節湯の色）と、湯の花の色の光
  const glow = ctx.createRadialGradient(CARD_W * 0.78, CARD_H * 0.2, 20, CARD_W * 0.78, CARD_H * 0.2, 620);
  glow.addColorStop(0, content.color + '55');
  glow.addColorStop(1, content.color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const waterTop = CARD_H - 280;
  const water = ctx.createLinearGradient(0, waterTop, 0, CARD_H);
  water.addColorStop(0, rgbaOf(bath.water, 0.55));
  water.addColorStop(1, rgbaOf(bath.water, 0.9));
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.moveTo(0, waterTop);
  for (let x = 0; x <= CARD_W; x += 20) ctx.lineTo(x, waterTop + Math.sin(x / 90) * 10);
  ctx.lineTo(CARD_W, CARD_H);
  ctx.lineTo(0, CARD_H);
  ctx.closePath();
  ctx.fill();

  // 札（上）: 種類と、湯の名
  const pad = 96;
  ctx.fillStyle = '#cfa962';
  ctx.font = `500 34px ${SANS}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(content.kind, pad, 150);
  const label = `本日 ${bath.name}`;
  ctx.font = `500 32px ${SANS}`;
  const lw = ctx.measureText(label).width + 44;
  ctx.strokeStyle = '#cfa962';
  ctx.lineWidth = 2;
  ctx.strokeRect(CARD_W - pad - lw, 106, lw, 60);
  ctx.fillText(label, CARD_W - pad - lw + 22, 148);

  // 題
  ctx.fillStyle = '#f2ead8';
  ctx.font = `600 76px ${SERIF}`;
  const titleLines = wrapText(ctx, content.title, CARD_W - pad * 2, 2);
  let y = 290;
  for (const l of titleLines) {
    ctx.fillText(l, pad, y);
    y += 96;
  }

  // 本文（または歌詞）
  y += 24;
  ctx.fillStyle = 'rgba(242, 234, 216, 0.86)';
  ctx.font = `400 42px ${SERIF}`;
  const bodyMax = content.notes ? 6 : 9;
  for (const l of wrapText(ctx, content.body, CARD_W - pad * 2, bodyMax)) {
    ctx.fillText(l, pad, y);
    y += 66;
  }

  // 旋律なら、音の粒（本文と湯の面のあいだの真ん中に）
  if (content.notes) {
    const notes = content.notes.slice(0, 32);
    const step = (CARD_W - pad * 2) / Math.max(notes.length, 1);
    const mid = Math.max(y + 140, (y + waterTop) / 2 + 80);
    notes.forEach((n, i) => {
      if (n.d == null) return;
      ctx.fillStyle = i % 4 === 0 ? '#cfa962' : 'rgba(242, 234, 216, 0.72)';
      ctx.beginPath();
      ctx.arc(pad + step * (i + 0.5), mid - n.d * 16, 10 + Math.min(n.b, 4) * 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 源泉（湯の花）
  if (content.seed) {
    ctx.fillStyle = content.color;
    ctx.beginPath();
    ctx.arc(pad + 14, waterTop + 84, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d1620';
    ctx.font = `500 34px ${SANS}`;
    const seedLine = wrapText(ctx, `湯の花「${content.seed}」から`, CARD_W - pad * 2 - 48, 1)[0];
    ctx.fillText(seedLine, pad + 46, waterTop + 96);
  }

  // 印: のれんの「ゆ」と、ひとこと
  const mark = CARD_H - 150;
  ctx.fillStyle = '#1f3550';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(pad, mark, 76, 76, 16) : ctx.rect(pad, mark, 76, 76);
  ctx.fill();
  ctx.fillStyle = '#6b4f33';
  ctx.fillRect(pad, mark, 76, 9);
  ctx.fillStyle = '#f2ead8';
  ctx.font = `600 44px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('ゆ', pad + 38, mark + 58);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(13, 22, 32, 0.85)';
  ctx.font = `500 32px ${SANS}`;
  ctx.fillText('スマホを、温泉にする', pad + 100, mark + 50);
  const d = `${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}`;
  ctx.textAlign = 'right';
  ctx.fillText(d, CARD_W - pad, mark + 50);
  ctx.textAlign = 'left';

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}
