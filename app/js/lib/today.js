// 今日の一湯: ホームに一枚だけ置く「次の一歩」を選ぶ。選ばせないために、こちらで一つに絞る。
// 優先: 湯の花の便り（3日以上前の湯の花）→ まだ作品がない人には一番湯の続き → 時刻の湯。

export const LETTER_DAYS = 3;
const DAY = 86400000;

/** 日付ごとに決まる小さな数（同じ日は、同じ便り）。 */
function dayKey(now) {
  const d = new Date(now);
  return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
}

/**
 * @param {{ seeds: {id:string,t:number,text:string}[], works: {id:string,kind?:string}[], now?: number, timeBath: object }} p
 * @returns {{ kind: 'letter', seed: object, days: number } | { kind: 'yuge' } | { kind: 'bath', bath: object }}
 */
export function pickToday({ seeds = [], works = [], now = Date.now(), timeBath }) {
  const old = seeds.filter((s) => now - s.t >= LETTER_DAYS * DAY).sort((a, b) => a.t - b.t);
  if (old.length) {
    const seed = old[dayKey(now) % old.length];
    return { kind: 'letter', seed, days: Math.floor((now - seed.t) / DAY) };
  }
  if (!seeds.length) return { kind: 'yuge' };
  return { kind: 'bath', bath: timeBath };
}

/** 「○日前のあなたから」の言い方。 */
export function daysAgo(days) {
  if (days >= 365) return `${Math.floor(days / 365)}年前`;
  if (days >= 60) return `${Math.floor(days / 30)}か月前`;
  if (days >= 14) return `${Math.floor(days / 7)}週間前`;
  return `${days}日前`;
}
