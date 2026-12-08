// 湯守に頼むときの、選んだ湯の花と仕立ての希望。画面をまたいで渡すだけの、小さな置き場。

export const MAX_SELECT = 5;

let ids = [];
let intent = {};
let fresh = null;

export const selection = {
  get: () => ids.slice(),
  set(list) {
    ids = [...new Set(list)].slice(0, MAX_SELECT);
  },
  toggle(id) {
    if (ids.includes(id)) ids = ids.filter((x) => x !== id);
    else if (ids.length < MAX_SELECT) ids = [...ids, id];
    return ids.includes(id);
  },
  clear() {
    ids = [];
    intent = {};
  },
  /** 仕立ての希望（form: 'serial', serialId など）。 */
  intent: () => ({ ...intent }),
  setIntent(o) {
    intent = { ...o };
  },
};

/** すくったばかりの湯の花（池で、そっと光らせる）。 */
export function markFresh(id) {
  fresh = id;
}
export function takeFresh() {
  const f = fresh;
  fresh = null;
  return f;
}
