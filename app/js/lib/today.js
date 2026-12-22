// 今日の一湯: ホームに一枚だけ置く「次の一歩」を選ぶ。選ばせないために、こちらで一つに絞る。
// 便り（3日以上前の、自分の湯の花）は一日おき。毎日届くと、便りではなく日課になる。間の日は、時刻の湯。

export const LETTER_DAYS = 3;
const DAY = 86400000;

/** 日付ごとに一つずつ増える数（同じ日は、同じ便り）。 */
function dayKey(now) {
  const d = new Date(now);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

/**
 * @param {{ seeds: {id:string,t:number,text:string}[], works: {id:string,kind?:string}[], now?: number, timeBath: object }} p
 * @returns {{ kind: 'letter', seed: object, days: number } | { kind: 'yuge' } | { kind: 'bath', bath: object }}
 */
export function pickToday({ seeds = [], works = [], now = Date.now(), timeBath }) {
  // おすそわけの湯の花は、昔の自分からの便りではないので、選ばない
  const old = seeds.filter((s) => s.from !== 'gift' && now - s.t >= LETTER_DAYS * DAY).sort((a, b) => a.t - b.t);
  const day = dayKey(now);
  if (old.length && day % 2 === 0) {
    const seed = old[(day / 2) % old.length];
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
