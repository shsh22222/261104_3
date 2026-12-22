// 外へのリンク。下駄箱から外湯（ほかのアプリ）へ出かけるときの URL だけを、慎重に通す。

/**
 * 続けて開きたいアプリの URL（ショートカットから ?then=xxx:// で渡せる）。
 * アプリ用のスキームだけを許す。http(s)・javascript・data・file などは通さない。
 * @param {string} search location.search の形（?then=...）
 * @returns {string|null}
 */
export function thenUrl(search) {
  try {
    const v = new URLSearchParams(search).get('then');
    if (v && /^[a-z][a-z0-9+.-]*:\/\//i.test(v) && !/^(https?|javascript|data|file|blob|vbscript|about|chrome|intent):/i.test(v)) return v;
  } catch {
    /* noop */
  }
  return null;
}

// 公開している宿（GitHub Pages）。claude.ai の試用版から贈るときは、ここを入口にする。
export const PUBLIC_URL = 'https://shsh22222.github.io/261104_3/';

/** 人に渡す宿の URL。試用版（アーティファクト）の中の URL は、ほかの人には開けない。 */
export function shareBase(preview, current) {
  return preview ? PUBLIC_URL : String(current).split(/[?#]/)[0];
}

/** ほかのアプリの中の小さなブラウザで開いているか。ここに置いた湯の花は、いつものブラウザからは見えない。 */
export function inAppBrowser(ua = '') {
  const m = /\b(Line)\/|(Instagram)|(FBAN|FBAV)|(Twitter)|(TikTok|musical_ly|BytedanceWebview)/i.exec(ua);
  if (!m) return null;
  return m[1] ? 'LINE' : m[2] ? 'Instagram' : m[3] ? 'Facebook' : m[4] ? 'X' : 'TikTok';
}
