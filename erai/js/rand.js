// 種から決まる乱数。同じ種なら、いつも同じ阿呆・同じ号外になる。
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (arr) => arr[Math.floor(next() * arr.length)];
  // avoid にあるものは、ほかに候補があるかぎり選ばない（同じネタが続くと冷めるので）
  const fresh = (arr, avoid = []) => {
    const left = arr.filter((x) => !avoid.includes(x));
    return pick(left.length ? left : arr);
  };
  return { next, pick, fresh };
}

export const newSeed = () => Math.floor(Math.random() * 4294967296);
