// #work-<id> 作品。読む（縦書き）、聴く（声・旋律）、続きを頼む、持ち出す。
// 源泉表示: どの湯の花から湧いたかを、いつも作品の下に。湧いたのはあなた、仕立てたのは湯守。

import { h, ICONS, toast, chip, copyText, saveFile, savedToast, canSaveFile, shareText, shareImage } from '../ui.js';
import { renderCard } from '../card.js';
import { installCard } from '../install.js';
import { yuTimeCard } from './yutime.js';
import { go } from '../nav.js';
import { get, settings, setSetting, updateWork, removeWork, flag } from '../store.js';
import { playScore } from '../music.js';
import { readAloud, canRead } from '../voice.js';
import { scoreToMidi } from '../lib/midi.js';
import { INSTRUMENTS, SCALES, scoreSeconds } from '../lib/compose.js';
import { serials } from '../lib/works.js';
import { mdhm } from '../lib/day.js';
import { selection } from '../selection.js';
import { clearCraft } from '../craft.js';

const VIA = {
  artifact: 'この場の Claude',
  key: 'Claude（あなたの API キーで）',
  paste: 'Claude のアプリ（貼り付け）',
  local: '湯の花の旋律（端末の中で）',
};
const KIND_LABEL = { story: '掌編', poem: '詩', song: '歌', tune: '湯の花の旋律' };

function safeName(s) {
  return (String(s || '無題').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || 'yu') + '';
}

function paragraphs(text) {
  return String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => h('p', null, p.split('\n').flatMap((line, i) => (i ? [h('br'), line] : [line]))));
}

export function workView(root, id) {
  const w = get().works.find((x) => x.id === id);
  let stop = () => {};
  const top = h('div', { class: 'work-top' }, h('button', { class: 'icon-btn', 'aria-label': '湯上がり処へ', onclick: () => go('lounge'), svg: ICONS.close }));
  root.append(top);

  if (!w) {
    root.append(h('div', { class: 'page' }, h('h1', { class: 'page-title', tabindex: '-1' }, 'この作品は、もう見当たりません。'), h('p', { class: 'muted' }, '手放したか、別の端末で仕立てたものかもしれません。'), h('button', { class: 'btn', onclick: () => go('lounge') }, '湯上がり処へ')));
    return () => {};
  }

  if (w.fresh) {
    updateWork(w.id, { fresh: false });
    clearCraft();
  }

  const isScore = (w.kind === 'song' || w.kind === 'tune') && w.score;
  const ser = w.kind === 'story' ? serials(get().works).find((s) => s.chapters.some((c) => c.id === w.id)) : null;
  const chapterIdx = ser ? ser.chapters.findIndex((c) => c.id === w.id) : -1;
  const inSerial = ser && ser.chapters.length > 1;

  const meta = [KIND_LABEL[w.kind], inSerial ? `${ser.title}・第${chapterIdx + 1}話` : null, mdhm(w.t)].filter(Boolean).join('・');
  const page = h('article', { class: 'page work work-' + w.kind, style: { '--c': w.source?.[0]?.color || '#7aa6a1' } });
  page.append(h('p', { class: 'eyebrow' }, meta), h('h1', { class: 'work-title', tabindex: '-1' }, w.title || '無題'));
  root.append(page);

  // ---- 本文（読みもの）----
  if (!isScore) {
    const vertical = w.kind === 'story' && settings().vertical;
    const reader = h('div', { class: 'reader' + (vertical ? ' is-vertical' : ''), tabindex: '0', 'aria-label': '本文' }, paragraphs(w.body));
    const readBtn = h('button', { class: 'chip', id: 'work-read', onclick: toggleRead, hidden: !canRead() }, '声で聴く');
    function toggleRead() {
      if (readBtn.classList.contains('is-on')) {
        stop();
        return;
      }
      readBtn.classList.add('is-on');
      readBtn.textContent = '止める';
      stop = readAloud(`${w.title}。\n\n${w.body}`, {
        onEnd: () => {
          readBtn.classList.remove('is-on');
          readBtn.textContent = '声で聴く';
        },
      });
    }
    const tools = h(
      'div',
      { class: 'work-tools' },
      w.kind === 'story'
        ? chip(vertical ? '横書きにする' : '縦書きにする', {
            onclick: () => {
              setSetting('vertical', !vertical);
              go('work-' + w.id);
            },
          })
        : null,
      readBtn,
    );
    page.append(tools, reader);
    if (vertical) requestAnimationFrame(() => (reader.scrollLeft = reader.scrollWidth));

    if (w.kind === 'story') {
      const nav = h('div', { class: 'serial-nav' });
      if (inSerial) {
        const prev = ser.chapters[chapterIdx - 1];
        const next = ser.chapters[chapterIdx + 1];
        nav.append(
          prev ? h('button', { class: 'btn btn-small btn-quiet', onclick: () => go('work-' + prev.id) }, '← 前の話') : h('span'),
          next ? h('button', { class: 'btn btn-small btn-quiet', onclick: () => go('work-' + next.id) }, '次の話 →') : h('span'),
        );
      }
      page.append(
        nav,
        h(
          'div',
          { class: 'continue-box' },
          h('p', { class: 'muted' }, inSerial && chapterIdx < ser.chapters.length - 1 ? 'この物語は、まだ続いています。' : '新しい湯の花を足すと、この物語が続きます。'),
          h(
            'button',
            {
              class: 'btn btn-primary',
              id: 'work-continue',
              onclick: () => {
                selection.clear();
                selection.setIntent({ form: 'serial', serialId: ser?.id || w.id });
                go(get().seeds.length ? 'yumori' : 'yuge');
              },
            },
            '続きを頼む',
          ),
        ),
      );
      if (w.summary) page.append(h('details', { class: 'send-box' }, h('summary', null, '湯守の覚え書き（あらすじ）'), h('p', { class: 'muted' }, w.summary)));
    }
  }

  // ---- 楽譜（歌・旋律）----
  if (isScore) {
    const score = w.score;
    const notes = score.melody.map((n, i) =>
      h('span', {
        class: 'note-dot' + (n.d == null ? ' is-rest' : ''),
        'data-i': i,
        style: { '--d': n.d == null ? 0 : n.d, '--b': n.b },
        'aria-hidden': 'true',
      }),
    );
    const staff = h('div', { class: 'yuzumen', 'aria-hidden': 'true' }, notes);
    const playBtn = h('button', { class: 'play-big', id: 'work-play', 'aria-label': '鳴らす', svg: ICONS.play2, onclick: togglePlay });
    let lit = null;
    function setPlaying(on) {
      playBtn.innerHTML = on ? ICONS.stop : ICONS.play2;
      playBtn.setAttribute('aria-label', on ? '止める' : '鳴らす');
      playBtn.classList.toggle('is-on', on);
      if (!on) {
        lit?.classList.remove('is-lit');
        lit = null;
      }
    }
    function togglePlay() {
      if (playBtn.classList.contains('is-on')) {
        stop();
        return;
      }
      setPlaying(true);
      stop = playScore(score, {
        onNote: (i) => {
          lit?.classList.remove('is-lit');
          lit = notes[i];
          lit?.classList.add('is-lit');
        },
        onEnd: () => setPlaying(false),
      });
    }
    const instChips = h('div', { class: 'chips' });
    const secs = Math.round(scoreSeconds(score));
    const moodEl = h('p', { class: 'work-mood' });
    const drawMood = () => (moodEl.textContent = [w.kind === 'tune' ? `${SCALES[score.scale]?.label || ''}・${INSTRUMENTS[score.instrument]?.label || ''}` : score.mood || SCALES[score.scale]?.label, `約${secs}秒`].filter(Boolean).join('・'));
    function drawInst() {
      drawMood();
      instChips.replaceChildren(
        ...Object.entries(INSTRUMENTS).map(([k, v]) =>
          chip(v.label, {
            selected: score.instrument === k,
            onclick: () => {
              stop();
              score.instrument = k;
              updateWork(w.id, { score });
              drawInst();
            },
          }),
        ),
      );
    }
    drawInst();
    page.append(
      moodEl,
      h('div', { class: 'player-box' }, playBtn, staff),
      h('div', { class: 'yumori-row' }, h('p', { class: 'eyebrow' }, '楽器'), instChips),
    );
    if (score.lyrics.length) page.append(h('section', { class: 'lyrics' }, h('h2', { class: 'group-title' }, '歌詞'), h('p', { class: 'lyrics-text' }, score.lyrics.flatMap((l, i) => (i ? [h('br'), l] : [l])))));
    if (score.stylePrompt || score.lyrics.length) {
      const req = [`曲名: ${score.title}`, score.stylePrompt ? `雰囲気: ${score.stylePrompt}` : null, score.lyrics.length ? `歌詞:\n${score.lyrics.join('\n')}` : null].filter(Boolean).join('\n\n');
      const reqEl = h('pre', { class: 'send-preview' }, req);
      page.append(
        h(
          'details',
          { class: 'send-box' },
          h('summary', null, '歌ってもらうための頼み書き（音楽AIへ）'),
          h('p', { class: 'fine' }, '歌声のある曲にしたいときは、この頼み書きを、お好みの音楽づくりのAIに渡してください。'),
          reqEl,
          h('button', { class: 'btn btn-small btn-quiet', onclick: () => copyText(req, reqEl) }, 'コピー'),
        ),
      );
    }
  }

  // ---- 源泉 ----
  const src = w.source || [];
  page.append(
    h(
      'section',
      { class: 'group source' },
      h('h2', { class: 'group-title' }, '源泉', h('span', { class: 'group-note' }, '湧いたのはあなた、仕立てたのは湯守')),
      src.length
        ? h(
            'ul',
            { class: 'source-list' },
            src.map((s) => h('li', null, h('span', { class: 'seed-dot', style: { '--c': s.color }, 'aria-hidden': 'true' }), h('span', { class: 'source-text' }, h('strong', null, s.text), h('span', null, [s.colorName, ...(s.tex || []), mdhm(s.t)].filter(Boolean).join('・'))))),
          )
        : null,
      h('p', { class: 'fine' }, `仕立て: ${VIA[w.via] || '湯守'}${w.via && w.via !== 'local' ? '。AIが書いたものです。' : ''}`),
    ),
  );

  // ---- 湯札（一枚の絵にして持ち出す）----
  // 共有シートも保存も、押した瞬間に呼ばないと断られるので、湯札は先に刷っておく
  let cardBlob = null;
  const cardReady = renderCard(w).then((b) => (cardBlob = b));
  const fudaBtn = h(
    'button',
    {
      class: 'btn btn-primary fuda-btn',
      id: 'work-card',
      onclick: async () => {
        const d = new Date(w.t || Date.now());
        const name = `yu-fuda-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${w.id.slice(0, 6)}.png`;
        if (cardBlob) {
          savedToast(await shareImage(cardBlob, name, w.title), '湯札を書き出しました。');
          return;
        }
        fudaBtn.disabled = true;
        fudaBtn.textContent = '湯札を刷っています…';
        await cardReady;
        fudaBtn.disabled = false;
        fudaBtn.textContent = '湯札にして持ち出す';
        toast('刷り上がりました。もう一度押すと、持ち出せます。');
      },
    },
    '湯札にして持ち出す',
  );
  page.append(h('div', { class: 'fuda-out' }, fudaBtn, h('p', { class: 'fine' }, '季節の湯の色をまとった一枚の絵に。持ち出すのは作品だけ。数字も名前も入りません。')));

  // 一番湯のあとに一度だけ: のれん掛けの誘いと、湯の時刻
  if (w.ichiban) {
    const inst = installCard();
    if (inst) page.append(inst);
    if (!flag('yuTime')) page.append(yuTimeCard({ compact: true }));
    page.append(
      h(
        'div',
        { class: 'continue-box' },
        h('p', { class: 'muted' }, '湯の花がもう少したまったら、湯守（AI）が物語や歌に仕立てます。'),
        h('button', { class: 'btn', id: 'work-home', onclick: () => go('home') }, '宿に入る'),
      ),
    );
  }

  // ---- 持ち出す ----
  const text = isScore ? [w.title, w.score.lyrics.join('\n')].filter(Boolean).join('\n\n') : `${w.title}\n\n${w.body}`;
  const out = h(
    'div',
    { class: 'work-out' },
    h('button', { class: 'btn btn-small btn-quiet', id: 'work-share', onclick: () => shareText({ title: w.title, text }) }, '文で分ける'),
    isScore
      ? canSaveFile('x.mid')
        ? h(
            'button',
            {
              class: 'btn btn-small btn-quiet',
              id: 'work-midi',
              onclick: async () => savedToast(await saveFile(`${safeName(w.title)}.mid`, new Blob([scoreToMidi(w.score)], { type: 'audio/midi' })), 'MIDIファイルを書き出しました。音楽ソフトで開けます。'),
            },
            'MIDIで持ち出す',
          )
        : null
      : h('button', { class: 'btn btn-small btn-quiet', id: 'work-text', onclick: async () => savedToast(await saveFile(`${safeName(w.title)}.txt`, text), '文字で書き出しました。') }, '文字で持ち出す'),
    h(
      'button',
      {
        class: 'btn btn-small btn-quiet btn-danger',
        onclick: (e) => {
          const b = e.currentTarget;
          if (!b.dataset.sure) {
            b.dataset.sure = '1';
            b.textContent = '手放す（消えて、戻りません）';
            return;
          }
          stop();
          removeWork(w.id);
          toast('作品を手放しました。湯の花は、池に残っています。');
          go('lounge');
        },
      },
      '手放す',
    ),
  );
  page.append(out);

  return () => stop();
}
