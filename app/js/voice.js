// 声ですくう（音声入力）と、声で聴く（読み上げ）。
// 話すほうが、打つより「言葉の手前」に近い。湯けむりは、できれば声で。
//
// Claude のアーティファクトでは、その場の dictation / tts を使う。PWA では端末の音声認識と読み上げを使う。

import { settings } from './store.js';

let dict = null;
let tts = null;
let warmed = null;
// アーティファクトの声の受け口は一度だけつなぎ、いま押されているボタンに配る
let current = null;
function wireDictation(d) {
  d.onPartial?.(({ text }) => current?.onPartial?.(text));
  d.onFinal?.(({ text }) => current?.onFinal?.(text));
  d.onState?.(({ state }) => state === 'idle' && current?.onIdle?.());
  return d;
}

function artifactUse(name) {
  try {
    if (typeof window.claude?.use === 'function') return Promise.resolve(window.claude.use(name)).catch(() => null);
  } catch {
    /* noop */
  }
  return Promise.resolve(null);
}

export function warmVoice() {
  if (!warmed) {
    warmed = Promise.all([artifactUse('dictation').then((d) => (dict = d ? wireDictation(d) : null)), artifactUse('tts').then((t) => (tts = t || null))]);
  }
  return warmed;
}

const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;

export const canDictate = () => !!dict || !!SR();

/**
 * 声ですくうボタン。使えない端末では出さない（アーティファクトの声は、後から灯る）。
 * @param {{ onPartial?: (t:string)=>void, onFinal: (t:string)=>void }} cb
 */
export function micButton({ onPartial, onFinal }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mic-btn';
  btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg><span class="mic-label">声ですくう</span>';
  btn.hidden = !canDictate();
  let stop = null;

  const setOn = (on) => {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('.mic-label').textContent = on ? '聴いています…（押して止める）' : '声ですくう';
    if (!on) stop = null;
  };

  btn.addEventListener('click', () => {
    if (stop) {
      stop();
      setOn(false);
      return;
    }
    if (dict) {
      // アーティファクト: クリックの中で、何も待たずに start する
      current = { onPartial, onFinal, onIdle: () => setOn(false) };
      dict.start().catch(() => setOn(false));
      setOn(true);
      stop = () => {
        dict.stop().catch(() => {});
        current = null;
      };
      return;
    }
    const Rec = SR();
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = 'ja-JP';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) onFinal(r[0].transcript);
        else interim += r[0].transcript;
      }
      onPartial?.(interim);
    };
    rec.onend = () => setOn(false);
    rec.onerror = () => setOn(false);
    try {
      rec.start();
      setOn(true);
      stop = () => {
        try {
          rec.stop();
        } catch {
          /* noop */
        }
      };
    } catch {
      setOn(false);
    }
  });

  warmVoice().then(() => {
    btn.hidden = !canDictate();
  });
  btn._stop = () => stop?.();
  return btn;
}

// ---- 読み上げ ----

function chunks(text, size) {
  const out = [];
  for (const para of String(text).split(/\n+/)) {
    let buf = '';
    for (const sentence of para.split(/(?<=[。！？!?])/)) {
      if ((buf + sentence).length > size && buf) {
        out.push(buf);
        buf = '';
      }
      buf += sentence;
    }
    if (buf.trim()) out.push(buf);
  }
  return out;
}

export const canRead = () => !!tts || 'speechSynthesis' in window;

/**
 * 声で聴く。終わったら onEnd。返り値で止める。
 * @returns {() => void}
 */
export function readAloud(text, { onEnd } = {}) {
  let cancelled = false;
  if (tts) {
    const lines = chunks(text, 1800).map((t) => ({ text: t }));
    tts
      .speak(lines)
      .catch(() => {})
      .finally(() => !cancelled && onEnd?.());
    return () => {
      cancelled = true;
      try {
        tts.stop();
      } catch {
        /* noop */
      }
      onEnd?.();
    };
  }
  if (!('speechSynthesis' in window)) {
    onEnd?.();
    return () => {};
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = synth.getVoices().find((v) => /^ja/i.test(v.lang)) || null;
  const parts = chunks(text, 180);
  let i = 0;
  const next = () => {
    if (cancelled) return;
    if (i >= parts.length) {
      onEnd?.();
      return;
    }
    const u = new SpeechSynthesisUtterance(parts[i++]);
    u.lang = 'ja-JP';
    u.rate = settings().voiceRate || 0.9;
    if (voice) u.voice = voice;
    u.onend = next;
    u.onerror = next;
    synth.speak(u);
  };
  next();
  return () => {
    cancelled = true;
    synth.cancel();
    onEnd?.();
  };
}
