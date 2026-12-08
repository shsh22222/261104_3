// 湯上がり処の作品の整理（純粋関数）。

/**
 * 連載の一覧。連載になっていない掌編も「第一話」として、続きを頼める候補に入れる。
 * @returns {{ id: string, title: string, chapters: object[] }[]} 新しく動いた順
 */
export function serials(works) {
  const groups = new Map();
  for (const w of works) {
    if (w.kind !== 'story') continue;
    const sid = w.serialId || w.id;
    if (!groups.has(sid)) groups.set(sid, []);
    groups.get(sid).push(w);
  }
  return [...groups.entries()]
    .map(([id, list]) => {
      const chapters = list.slice().sort((a, b) => (a.chapter || 1) - (b.chapter || 1) || a.t - b.t);
      const root = chapters.find((w) => w.id === id) || chapters[0];
      return { id, title: root.serialTitle || root.title || '無題', chapters, latest: Math.max(...list.map((w) => w.t)) };
    })
    .sort((a, b) => b.latest - a.latest);
}

/** 連載の次の話数。 */
export function nextChapter(serial) {
  return Math.max(0, ...serial.chapters.map((w) => w.chapter || 1)) + 1;
}

/** 湯の花の写し（作品の源泉表示のため。元の湯の花が湯に還っても残る）。 */
export function sourceOf(seeds) {
  return seeds.map((s) => ({ id: s.id, t: s.t, text: s.text, color: s.color, colorName: s.colorName || '', tex: s.tex || [] }));
}

/** 本文の書き出し（一覧用）。 */
export function excerpt(text, n = 46) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return [...s].length > n ? [...s].slice(0, n).join('') + '…' : s;
}
