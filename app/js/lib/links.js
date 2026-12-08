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
