// AIの置き場所。湯守（作品を仕立てる）と番頭（考えごとを預かる）は裏方で、会話はしない。頼んで、受け取るだけ。
//
// 道は三つ:
//   artifact … Claude のアーティファクトとして開いているとき、その場の Claude に頼む（鍵は要らない）
//   key      … 帳場に置いた自分の API キーで、公式 SDK を通して Claude に頼む（キーは端末の中だけ）
//   none     … 頼み書きをコピーして、Claude のアプリへ手渡す
//
// 送るのは、利用者が選んだ湯の花と、脱衣所で書いた言葉だけ。送る前に、画面で文面を見せる。

import { settings, getKey } from './store.js';
import { extractJSON } from './lib/prompts.js';

export const DEFAULT_MODEL = 'claude-opus-5-5';
export const MODELS = [
  { id: 'claude-opus-5-5', label: 'Opus 5.5（既定・丁寧）' },
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5（軽やか）' },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5（速い・安い）' },
];

// 変数にしておくと、プレビュー版のまとめ（esbuild）に SDK が入らない
const SDK_PATH = '../vendor/anthropic-sdk.js';

let sample = null;
let samplePromise = null;
let sdk = null;

function artifactUse(name) {
  try {
    if (typeof window !== 'undefined' && typeof window.claude?.use === 'function') return Promise.resolve(window.claude.use(name)).catch(() => null);
  } catch {
    /* noop */
  }
  return Promise.resolve(null);
}

/** アーティファクトの Claude を、早めに呼び出しておく（答えは後から来る）。 */
export function warmAI() {
  if (!samplePromise) {
    samplePromise = artifactUse('sample').then((s) => {
      sample = typeof s === 'function' ? s : null;
      return sample;
    });
  }
  return samplePromise;
}

/** いま使える道。 */
export function aiMode() {
  if (sample) return 'artifact';
  if (getKey()) return 'key';
  return 'none';
}

/** 少しだけ待って、アーティファクトの Claude が来るか確かめる。 */
export async function resolveAIMode(timeout = 1500) {
  await Promise.race([warmAI(), new Promise((r) => setTimeout(r, timeout))]);
  return aiMode();
}

export class AIError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const MESSAGES = {
  auth: '鍵が合わないようです。帳場で API キーを確かめてください。',
  busy: '湯守が立てこんでいます。少し置いてから、もう一度どうぞ。',
  offline: 'つながりません。電波のよいところで、もう一度どうぞ。',
  refusal: 'この湯の花は、湯守には仕立てられませんでした。別の湯の花でどうぞ。',
  not_granted: 'この場所では、Claude に頼むことが許されていません。',
  aborted: '途中でやめました。',
  bad: '頼み書きがうまく届きませんでした。',
  empty: '返事が空でした。もう一度どうぞ。',
  api: '湯守のところで何かがうまくいきませんでした。少し置いてから、もう一度どうぞ。',
  no_ai: 'AIの道がありません。',
};

function err(code) {
  return new AIError(code, MESSAGES[code] || MESSAGES.api);
}

async function loadSDK() {
  if (!sdk) sdk = await import(/* @vite-ignore */ SDK_PATH);
  return sdk.Anthropic;
}

function mapSDKError(e, A) {
  if (e instanceof AIError) return e;
  if (A) {
    if (e instanceof A.APIUserAbortError) return err('aborted');
    if (e instanceof A.AuthenticationError || e instanceof A.PermissionDeniedError) return err('auth');
    if (e instanceof A.RateLimitError) return err('busy');
    if (e instanceof A.BadRequestError || e instanceof A.NotFoundError) return err('bad');
    if (e instanceof A.APIConnectionError) return err('offline');
    if (e instanceof A.InternalServerError) return err('busy');
    if (e instanceof A.APIError) return err('api');
  }
  if (e?.name === 'AbortError') return err('aborted');
  return err('api');
}

/** 自分の API キーで、公式 SDK を通して頼む。拒否されたときは、サーバー側の既定の代わりの湯守に回す。 */
async function viaKey({ system, user, schema, effort, maxTokens, onText, signal }) {
  let A = null;
  try {
    A = await loadSDK();
    const client = new A({ apiKey: getKey(), dangerouslyAllowBrowser: true, maxRetries: 2 });
    const stream = client.beta.messages.stream(
      {
        model: settings().aiModel || DEFAULT_MODEL,
        max_tokens: maxTokens,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        messages: [{ role: 'user', content: user }],
        output_config: schema ? { effort, format: { type: 'json_schema', schema } } : { effort },
      },
      { signal },
    );
    stream.on('text', (_delta, snapshot) => onText?.(snapshot));
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw err('refusal');
    const text = msg.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('');
    return { text, truncated: msg.stop_reason === 'max_tokens' };
  } catch (e) {
    throw mapSDKError(e, A);
  }
}

/** アーティファクトの Claude に頼む。こちらは記憶を持たないので、作法と素材と形を一度に渡す。 */
async function viaArtifact({ system, user, schema, onText, signal, tier }) {
  const input = schema ? `${system}\n\nJSON だけを返してください。次の JSON Schema に従います:\n${JSON.stringify(schema)}\n\n${user}` : `${system}\n\n${user}`;
  try {
    if (schema && typeof sample.json === 'function') return { value: await sample.json(input, { signal, modelTier: tier }) };
    const r = await sample(input, { signal, modelTier: tier, onText: onText ? ({ text }) => onText(text) : undefined });
    return { text: r?.text || '', truncated: !!r?.truncated };
  } catch (e) {
    if (e?.code === 'not_granted') {
      sample = null;
      throw err('not_granted');
    }
    if (e?.code === 'rate_limited') throw err('busy');
    if (e?.name === 'AbortError' || signal?.aborted) throw err('aborted');
    throw err('api');
  }
}

/**
 * 文章を仕立ててもらう（小説・詩・連載）。onText には、それまでの全文が渡る。
 * @returns {Promise<{ text: string, truncated: boolean, via: string }>}
 */
export async function craftText({ system, user, onText, signal, effort = 'high' }) {
  const mode = aiMode();
  if (mode === 'none') throw err('no_ai');
  const r = mode === 'artifact' ? await viaArtifact({ system, user, onText, signal, tier: 'complex' }) : await viaKey({ system, user, effort, maxTokens: 64000, onText, signal });
  if (!r.text?.trim()) throw err('empty');
  return { ...r, via: mode };
}

/**
 * JSON で返してもらう（歌の楽譜、番頭の仕分け）。
 * @returns {Promise<{ value: any, via: string }>}
 */
export async function craftJSON({ system, user, schema, signal, effort = 'medium' }) {
  const mode = aiMode();
  if (mode === 'none') throw err('no_ai');
  const r = mode === 'artifact' ? await viaArtifact({ system, user, schema, signal, tier: 'default' }) : await viaKey({ system, user, schema, effort, maxTokens: 16000, signal });
  const value = r.value ?? extractJSON(r.text);
  if (!value || typeof value !== 'object') throw err('empty');
  return { value, via: mode };
}
