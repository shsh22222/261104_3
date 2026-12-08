// ハッシュによる画面遷移。ルート名は英数字とハイフンのみ（#home, #play-watcher, #work-xxxx など）。
// タブは三つ: 湯（湯船）・湧（湯の花の池）・遊（湯上がり処）。

export const TABS = ['home', 'spring', 'lounge'];

let lastTab = 'home';
let renderHook = () => {};

export function setRenderHook(fn) {
  renderHook = fn;
}

export function currentRoute() {
  const raw = location.hash.replace(/^#/, '').split('?')[0];
  return raw || 'home';
}

export function rememberTab(name) {
  if (TABS.includes(name) || ['practice', 'daily', 'learn', 'prefs', 'sky'].includes(name) || name.startsWith('work-')) lastTab = name;
}

export function go(name) {
  if (currentRoute() === name) renderHook();
  else location.hash = name;
}

/** 没入画面から、元いたタブに戻る。 */
export function back() {
  go(lastTab);
}
