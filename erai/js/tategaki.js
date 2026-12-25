// 縦書きの組版（canvas 用）。文字の並びを決めるところは純粋関数。
const NO_HEAD = new Set([...'、。，．・：；？！」』）】〉》ーぁぃぅぇぉっゃゅょァィゥェォッャュョ…々％']);
const NO_TAIL = new Set([...'「『（【〈《']);
export const ROTATE = new Set([...'ー〜～…―—「」『』（）【】〈〉《》＝：；-']);
export const CORNER = new Set([...'、。，．']);
export const SMALL = new Set([...'ぁぃぅぇぉっゃゅょァィゥェォッャュョ']);

const KANJI = '〇一二三四五六七八九';

// 数字と単位を、縦書き向けに直す（12→十二、2025→二〇二五、3.8→三・八、km→キロ）
export function forVertical(text) {
  return String(text)
    .normalize('NFC')
    .replace(/([\d万億兆京])km/g, '$1キロ')
    .replace(/(\d)m(?![a-zA-Z])/g, '$1メートル')
    .replace(/\d+(\.\d+)?/g, (n) => {
      const [i, f] = n.split('.');
      const v = Number(i);
      let s;
      if (i.length <= 2 && String(v) === i) {
        s = v < 10 ? KANJI[v] : `${v >= 20 ? KANJI[Math.floor(v / 10)] : ''}十${v % 10 ? KANJI[v % 10] : ''}`;
      } else s = [...i].map((c) => KANJI[c]).join('');
      return f ? `${s}・${[...f].map((c) => KANJI[c]).join('')}` : s;
    })
    .replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
}

// 一行 n 字で折る。行頭・行末に来てはいけない字は、前後の行へ送る
export function wrap(text, n) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = [];
    for (const ch of [...para]) {
      if (line.length >= n) {
        if (NO_HEAD.has(ch) && line.length < n + 1) {
          line.push(ch); // ぶら下げ
          continue;
        }
        const carry = [];
        if (NO_HEAD.has(ch)) do carry.unshift(line.pop()); while (NO_HEAD.has(carry[0]) && line.length > 1);
        while (line.length > 1 && NO_TAIL.has(line[line.length - 1])) carry.unshift(line.pop());
        out.push(line.join(''));
        line = carry;
      }
      line.push(ch);
    }
    out.push(line.join(''));
  }
  return out;
}

// (x, y) は一行目の右上。左へ進む。使った幅を返す
export function drawVertical(g, lines, x, y, size, lineGap, font, pitch = 1.04) {
  g.save();
  g.font = `${font.weight || 400} ${size}px ${font.family}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    const cx = x - size / 2 - i * lineGap;
    [...ln].forEach((ch, j) => {
      const cy = y + size / 2 + j * size * pitch;
      if (ROTATE.has(ch)) {
        g.save();
        g.translate(cx, cy);
        g.rotate(Math.PI / 2);
        if (ch === 'ー' || ch === '〜' || ch === '～') g.scale(1, -1);
        g.fillText(ch, 0, 0);
        g.restore();
      } else if (CORNER.has(ch)) g.fillText(ch, cx + size * 0.58, cy - size * 0.58);
      else if (SMALL.has(ch)) g.fillText(ch, cx + size * 0.1, cy - size * 0.1);
      else g.fillText(ch, cx, cy);
    });
  });
  g.restore();
  return lines.length * lineGap;
}
