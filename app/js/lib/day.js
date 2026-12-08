// 日付まわりの小さな純粋関数。

const DAY = 86400000;

/** 端末のローカル日付での通し日数。日替わりの選択に使う。 */
export function dayIndex(date = new Date()) {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(local / DAY);
}

/** 一日の時間帯。朝・昼・夕・夜。 */
export function partOfDay(date = new Date()) {
  const h = date.getHours();
  if (h >= 4 && h < 10) return 'morning';
  if (h >= 10 && h < 17) return 'day';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

/** 日付ごとに決まった要素を一つ選ぶ（同じ日は同じもの）。 */
export function pickDaily(list, date = new Date(), offset = 0) {
  if (!list.length) return undefined;
  const i = (dayIndex(date) + offset) % list.length;
  return list[(i + list.length) % list.length];
}

/** 「今日」「昨日」「3日前」のような相対表記。 */
export function relativeDay(t, now = Date.now()) {
  const d = dayIndex(new Date(now)) - dayIndex(new Date(t));
  if (d <= 0) return '今日';
  if (d === 1) return '昨日';
  return `${d}日前`;
}

export function hhmm(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function mmss(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * いまの時刻の光。ホームの背景ににじませる。透明度つきなので夜／朝どちらのテーマにも馴染む。
 * @returns {{ name: string, glow: string }}
 */
export function skyTone(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 4 && h < 6) return { name: '夜明け', glow: 'rgba(226, 142, 122, 0.26)' };
  if (h >= 6 && h < 10) return { name: '朝', glow: 'rgba(238, 196, 122, 0.22)' };
  if (h >= 10 && h < 16) return { name: '昼', glow: 'rgba(148, 194, 234, 0.22)' };
  if (h >= 16 && h < 19) return { name: '夕暮れ', glow: 'rgba(226, 138, 88, 0.26)' };
  return { name: '夜', glow: 'rgba(96, 112, 206, 0.22)' };
}

/**
 * 脱衣所の預かりものが戻る時刻。
 * after: 湯上がり（30分後） / tonight: 今夜20時（過ぎていれば3時間後） / morning: 明日の朝7時
 */
export function dueTime(when, now = new Date()) {
  const t = now.getTime();
  if (when === 'after') return t + 30 * 60000;
  if (when === 'tonight') {
    const d = new Date(now);
    d.setHours(20, 0, 0, 0);
    return d.getTime() > t + 30 * 60000 ? d.getTime() : t + 3 * 3600000;
  }
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(7, 0, 0, 0);
  return d.getTime();
}

/** 季節（湯の花に添える）。 */
export function seasonWord(date = new Date()) {
  const m = date.getMonth() + 1;
  if (m >= 3 && m <= 5) return '春';
  if (m >= 6 && m <= 8) return '夏';
  if (m >= 9 && m <= 11) return '秋';
  return '冬';
}

/** 「12月8日 20:00」 */
export function mdhm(t) {
  const d = new Date(t);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hhmm(d)}`;
}
