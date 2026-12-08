// 湯の花の池。湯の花は、すくった時刻に応じて深く沈む（時間は数ではなく、深さで表す）。

import { hash32 } from './sky.js';

const DAY = 86400000;

/** 経過時間 → 深さ（0: 水面、1: 底）。今日は水面近く、一週間でなかほど、数か月で底のほう。 */
export function depthOf(ageMs) {
  const days = Math.max(0, ageMs) / DAY;
  return Math.min(1, Math.log1p(days) / Math.log1p(120));
}

/**
 * 湯の花の位置と大きさ（％）。同じ湯の花は、いつも同じ場所に浮かぶ。
 * @returns {{ x: number, y: number, size: number, delay: number, opacity: number }}
 */
export function flowerPlace(id, t, now = Date.now()) {
  const h = hash32(String(id));
  const depth = depthOf(now - t);
  const jitter = ((h >>> 13) % 1000) / 1000;
  const y = Math.min(88, Math.max(12, 14 + depth * 70 + (jitter - 0.5) * 10)); // 12〜88
  // 池は丸い。上と下ほど幅が狭いので、横の位置を楕円の内側に収める
  const half = 42 * Math.sqrt(Math.max(0.06, 1 - ((y - 50) / 44) ** 2));
  const x = 50 + ((h % 8400) / 4200 - 1) * half; // 8〜92 の内側
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    size: Math.round((1 - depth * 0.45) * (0.85 + ((h >>> 7) % 30) / 100) * 100) / 100,
    delay: ((h >>> 3) % 6000) / 1000,
    opacity: Math.round((1 - depth * 0.6) * 100) / 100,
  };
}
