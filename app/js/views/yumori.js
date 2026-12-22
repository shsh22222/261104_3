// #yumori 湯守に頼む。選んだ湯の花を、掌編小説・詩・歌・連載の続きに仕立ててもらう。
// 湯守は話しかけない。頼んで、受け取るだけ。送る文面は、送る前に見せる。

import { h, header, ICONS, toast, chip, copyText } from '../ui.js';
import { go } from '../nav.js';
import { get, settings } from '../store.js';
import { bell } from '../audio.js';
import { resolveAIMode, aiMode, MODELS, DEFAULT_MODEL } from '../ai.js';
import { craftJob, onCraft, startCraft, cancelCraft, clearCraft, placeWork, placeText } from '../craft.js';
import { FORMS, TONES, LENGTHS, buildStoryPrompt, buildSongPrompt, handoffText, claudeUrl, parseTitled, parseLyrics, extractJSON } from '../lib/prompts.js';
import { normalizeScore, seedTune } from '../lib/compose.js';
import { serials } from '../lib/works.js';
import { bathFor } from '../lib/baths.js';
import { selection } from '../selection.js';
import { seedMeta } from './spring.js';

function mergedTune(seeds) {
  return seedTune({ text: seeds.map((s) => s.text).join('、'), color: seeds[0]?.color, tex: seeds[0]?.tex });
}

export function yumoriView(root) {
  const all = get().seeds;
  let ids = selection.get().filter((id) => all.some((s) => s.id === id));
  if (!ids.length)
    ids = all
      .slice()
      .sort((a, b) => b.t - a.t)
      .slice(0, 3)
      .map((s) => s.id);
  const seeds = ids.map((id) => all.find((s) => s.id === id)).filter(Boolean);
  const intent = selection.intent();
  const sers = serials(get().works);
  let form = intent.form === 'serial' && sers.length ? 'serial' : 'story';
  let serialId = intent.serialId && sers.some((x) => x.id === intent.serialId) ? intent.serialId : sers[0]?.id;
  if (['poem', 'song'].includes(intent.form)) form = intent.form;
  let tone = TONES.some((t) => t.id === intent.tone) ? intent.tone : 'gentle';
  let length = LENGTHS[intent.length] ? intent.length : 'normal';

  root.append(header('湯守に頼む', '湯の花を、作品に仕立てます。湯守は話しかけません。頼んで、受け取るだけ。', h('button', { class: 'icon-btn', 'aria-label': '湯上がり処へ', onclick: () => go('lounge'), svg: ICONS.close })));
  const page = h('div', { class: 'page yumori' });
  root.append(page);

  if (!seeds.length) {
    page.append(
      h('p', { class: 'empty-title' }, 'まだ、湯の花がありません。'),
      h('p', { class: 'muted' }, '湯守が仕立てるのは、あなたから湧いたものだけです。まず、湯けむりをすくってみてください。'),
      h('div', { class: 'exit-actions' }, h('button', { class: 'btn btn-primary', onclick: () => go('yuge') }, 'すくう')),
    );
    return () => {};
  }

  const bath = bathFor(new Date());

  function prompt() {
    if (form === 'song') return buildSongPrompt({ seeds, tone, bath });
    if (form === 'serial') {
      const ser = sers.find((x) => x.id === serialId);
      const last = ser.chapters.at(-1);
      return buildStoryPrompt({
        seeds,
        form: 'serial',
        tone,
        length,
        bath,
        serial: { title: ser.title, chapters: ser.chapters.map((w, i) => ({ chapter: w.chapter || i + 1, title: w.title, summary: w.summary })), lastBody: last.body || '' },
      });
    }
    return buildStoryPrompt({ seeds, form, tone, length, bath });
  }

  // ---- 源泉 ----
  const source = h(
    'section',
    { class: 'group' },
    h('h2', { class: 'group-title' }, '源泉', h('span', { class: 'group-note' }, 'この湯の花から仕立てます')),
    h(
      'ul',
      { class: 'source-list' },
      seeds.map((s) => h('li', null, h('span', { class: 'seed-dot', style: { '--c': s.color }, 'aria-hidden': 'true' }), h('span', { class: 'source-text' }, h('strong', null, s.text), h('span', null, seedMeta(s))))),
    ),
    h(
      'button',
      {
        class: 'row-link',
        onclick: () => {
          selection.set(ids);
          go('spring');
        },
      },
      '湯の花を選びなおす',
      h('span', { svg: ICONS.arrow }),
    ),
  );

  // ---- 仕立て ----
  const formChips = h('div', { class: 'chips' });
  const serialPick = h('div', { class: 'serial-pick' });
  const toneChips = h('div', { class: 'chips' });
  const lengthRow = h('div', { class: 'yumori-row' });
  // 湯加減と長さは、おまかせでいい。変えたい人だけが開く
  const fineSum = h('summary', null);
  const fineTune = h('details', { class: 'send-box', id: 'ym-fine' }, fineSum, h('div', { class: 'yumori-row' }, h('p', { class: 'eyebrow' }, '湯加減'), toneChips), lengthRow);
  const preview = h('pre', { class: 'send-preview' });
  const previewBox = h('details', { class: 'send-box', id: 'ym-preview' }, h('summary', null, '湯守に渡すもの（送られる文面）を見る'), preview);
  const aiLine = h('p', { class: 'ai-line' });
  const actions = h('div', { class: 'yumori-actions' });
  const work = h('div', { class: 'yumori-work' });

  function drawChoices() {
    const forms = Object.entries(FORMS).filter(([k]) => k !== 'serial' || sers.length);
    formChips.replaceChildren(
      ...forms.map(([k, f]) =>
        chip(f.label, {
          selected: form === k,
          onclick: () => {
            form = k;
            drawChoices();
          },
        }),
      ),
    );
    serialPick.replaceChildren();
    if (form === 'serial') {
      serialPick.append(
        h('label', { class: 'pref', for: 'ym-serial' }, h('span', { class: 'pref-text' }, h('span', { class: 'pref-label' }, 'どの物語の続きを')), h(
          'select',
          { id: 'ym-serial', onchange: (e) => ((serialId = e.target.value), refresh()) },
          sers.map((x) => h('option', { value: x.id, selected: x.id === serialId }, `${x.title}（第${x.chapters.length}話まで）`)),
        )),
      );
    }
    toneChips.replaceChildren(
      ...TONES.map((t) =>
        chip(t.label, {
          selected: tone === t.id,
          onclick: () => {
            tone = t.id;
            drawChoices();
          },
        }),
      ),
    );
    fineSum.textContent = `湯加減: ${[TONES.find((t) => t.id === tone)?.label, form !== 'song' ? LENGTHS[length].label : null].filter(Boolean).join('・')}`;
    lengthRow.replaceChildren();
    if (form !== 'song') {
      lengthRow.append(
        h('p', { class: 'eyebrow' }, '長さ'),
        h(
          'div',
          { class: 'chips' },
          Object.entries(LENGTHS).map(([k, l]) =>
            chip(l.label, {
              selected: length === k,
              onclick: () => {
                length = k;
                drawChoices();
              },
            }),
          ),
        ),
      );
    }
    refresh();
  }

  function refresh() {
    const p = prompt();
    preview.textContent = `${p.system}\n\n---\n\n${p.user}`;
  }

  function drawActions(mode) {
    actions.replaceChildren();
    if (mode === 'artifact') aiLine.textContent = 'この場の Claude が、湯守を務めます。';
    else if (mode === 'key') aiLine.textContent = `あなたの API キーで、Claude ${(MODELS.find((m) => m.id === (settings().aiModel || DEFAULT_MODEL)) || MODELS[0]).label.replace(/（.*/, '')} が湯守を務めます。`;
    else aiLine.textContent = 'いまは AI の湯守がいません。頼み書きを Claude のアプリへ持っていくか、帳場で API キーを置いてください。歌は、湯の花だけでも鳴らせます。';
    if (mode !== 'none') actions.append(h('button', { class: 'btn btn-primary btn-wide', id: 'ym-go', onclick: run }, '湯守に頼む'));
    actions.append(
      h('button', { class: 'btn btn-quiet', id: 'ym-handoff', onclick: handoff }, mode === 'none' ? '頼み書きを Claude のアプリへ' : 'Claude のアプリで仕立てる'),
      h('button', { class: 'btn btn-quiet', id: 'ym-tune', onclick: localTune }, '湯の花だけで鳴らす'),
    );
    if (mode === 'none') actions.append(h('button', { class: 'row-link', onclick: () => go('prefs') }, '帳場で API キーを置く', h('span', { svg: ICONS.arrow })));
  }

  const order = () => ({ ids, form, tone, length, ...(form === 'serial' ? { serialId } : {}) });

  function open(w) {
    selection.clear();
    bell('soft');
    go('work-' + w.id);
  }

  function run() {
    clearCraft();
    startCraft(order(), seeds, prompt());
  }

  // 仕立ての様子。この画面を離れても仕立ては続き、戻ってくれば続きが見える
  const live = h('p', { class: 'yumori-live', 'aria-live': 'off' });
  const brewing = h(
    'div',
    { class: 'brewing' },
    h('div', { class: 'yuge-steam', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')),
    h('p', { class: 'brewing-title', role: 'status' }, '湯守が仕立てています…'),
    h('p', { class: 'fine' }, 'この画面を離れても、仕立ては続きます。できたら、湯船でお知らせします。'),
    live,
    h('div', { class: 'exit-actions' }, h('button', { class: 'btn btn-primary', id: 'ym-wait', onclick: () => go('home') }, '湯船で待つ'), h('button', { class: 'btn btn-quiet', id: 'ym-cancel', onclick: cancelCraft }, 'やめる')),
  );
  function drawJob() {
    const job = craftJob();
    const busy = job?.status === 'busy';
    page.classList.toggle('is-busy', busy);
    if (busy) {
      live.textContent = job.text.slice(-280);
      if (!brewing.isConnected) {
        work.replaceChildren(brewing);
        brewing.scrollIntoView({ block: 'center' });
      }
      return;
    }
    if (job?.status === 'done') {
      clearCraft();
      selection.clear();
      go('work-' + job.workId);
      return;
    }
    if (job?.status === 'failed') {
      clearCraft();
      work.replaceChildren(h('p', { class: 'error-line', role: 'alert' }, job.error));
    } else if (brewing.isConnected) work.replaceChildren();
  }

  function localTune() {
    const score = mergedTune(seeds);
    open(placeWork(order(), seeds, { kind: 'tune', title: score.title, body: '', score, via: 'local' }));
  }

  function handoff() {
    const p = prompt();
    const text = handoffText(p, form);
    const url = claudeUrl(text);
    const out = h('pre', { class: 'send-preview handoff-text' }, text);
    const paste = h('textarea', { class: 'field-text', id: 'ym-paste', rows: '6', placeholder: '仕立てあがった文章を、ここに貼り付け' });
    work.replaceChildren(
      h(
        'section',
        { class: 'handoff' },
        h('h2', { class: 'group-title' }, '頼み書きを、Claude のアプリへ'),
        h('p', { class: 'muted' }, 'この頼み書きを Claude に渡すと、湯守と同じ作法で仕立ててくれます。仕立てあがったら、下に貼り付けて湯上がり処に置けます。'),
        h(
          'div',
          { class: 'exit-actions' },
          h('button', { class: 'btn btn-primary', onclick: () => copyText(text, out) }, '頼み書きをコピー'),
          url ? h('a', { class: 'btn btn-quiet', href: url, target: '_blank', rel: 'noopener' }, 'Claude で開く') : null,
        ),
        h('details', { class: 'send-box' }, h('summary', null, '頼み書きを見る'), out),
        paste,
        h(
          'button',
          {
            class: 'btn',
            id: 'ym-paste-save',
            onclick: () => {
              const v = paste.value.trim();
              if (!v) {
                toast('仕立てあがった文章を、貼り付けてください。');
                return;
              }
              if (form !== 'song') {
                open(placeText(order(), seeds, v, 'paste'));
                return;
              }
              // 歌: 楽譜（JSON）ならそのまま鳴らす。ふつうの文章なら、歌詞を湯の花の旋律に載せる
              const given = normalizeScore(extractJSON(v));
              const parsed = parseTitled(v);
              const score = given || { ...mergedTune(seeds), title: parsed.title, lyrics: parseLyrics(parsed.body) };
              open(placeWork(order(), seeds, { kind: 'song', title: score.title, body: score.lyrics.join('\n'), score, via: 'paste' }));
            },
          },
          '湯上がり処に置く',
        ),
      ),
    );
  }

  page.append(
    source,
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, '仕立て'),
      formChips,
      serialPick,
      fineTune,
    ),
    h('section', { class: 'group yumori-ask' }, aiLine, actions, work, previewBox),
  );
  drawChoices();
  drawActions(aiMode());
  resolveAIMode().then(drawActions);
  drawJob();
  return onCraft(drawJob);
}
