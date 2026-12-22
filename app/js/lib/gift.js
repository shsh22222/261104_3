// おすそわけ湯: 湯の花を一つ、リンクに入れて贈る。サーバーには何も送らない（内容はリンクそのものに入る）。
// 形: <アプリのURL>#gift-<base64url(JSON)>。受け取る側は、必ず検査してから使う。

export const GIFT_MAX = 120;
const HEX = /^#[0-9a-f]{6}$/i;

function toB64url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** 贈る湯の花を、リンクの末尾（#gift- の後ろ）にする。 */
export function encodeGift({ text, color, colorName }) {
  const t = [...String(text || '').trim()].slice(0, GIFT_MAX).join('');
  const payload = { v: 1, t };
  if (HEX.test(color || '')) payload.c = color.toLowerCase();
  if (colorName) payload.n = [...String(colorName)].slice(0, 6).join('');
  return toB64url(new TextEncoder().encode(JSON.stringify(payload)));
}

/** リンクの末尾から湯の花を取り出す。おかしなものは null。 */
export function decodeGift(code) {
  try {
    if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{4,1200}$/.test(code)) return null;
    const obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fromB64url(code)));
    if (!obj || obj.v !== 1 || typeof obj.t !== 'string') return null;
    // 制御文字は落とし、長さを守る
    const text = [...obj.t.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, ' ').trim()].slice(0, GIFT_MAX).join('');
    if (!text) return null;
    return {
      text,
      color: HEX.test(obj.c || '') ? obj.c : '#7aa6a1',
      colorName: typeof obj.n === 'string' ? [...obj.n].slice(0, 6).join('') : '',
    };
  } catch {
    return null;
  }
}

/**
 * 贈るリンク。base はアプリの URL（# より前）。
 * openExternalBrowser=1 は LINE の決まり。LINE の中の小さなブラウザではなく、いつものブラウザで開いてもらう
 * （中のブラウザで受け取ると、湯の花がそこに閉じこめられて、あとで見つからなくなる）。
 */
export function giftUrl(base, seed) {
  return `${String(base).split(/[?#]/)[0]}?openExternalBrowser=1#gift-${encodeGift(seed)}`;
}
