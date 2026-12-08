// #yumori 湯守に頼む。選んだ湯の花を、掌編小説・詩・歌・連載の続きに仕立ててもらう。
// 湯守は話しかけない。頼んで、受け取るだけ。送る文面は、送る前に見せる。

import { h, header, ICONS, toast, chip, copyText } from '../ui.js';
import { go } from '../nav.js';
import { get, settings, addWork, updateWork } from '../store.js';
import { bell } from '../audio.js';
import { resolveAIMode, aiMode, craftText, craftJSON, MODELS, DEFAULT_MODEL } from '../ai.js';
import { FORMS, TONES, LENGTHS, buildStoryPrompt, buildSongPrompt, handoffText, claudeUrl, parseTitled } from '../lib/prompts.js';
import { normalizeScore, seedTune } from '../lib/compose.js';
import { serials, sourceOf } from '../lib/works.js';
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
  let tone = 'gentle';
  let length = 'normal';
  let controller = null;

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
  const preview = h('pre', { class: 'send-preview' });
  const previewBox = h('details', { class: 'send-box' }, h('summary', null, '湯守に渡すもの（送られる文面）を見る'), preview);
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

  function save(fields) {
    const w = addWork({ seeds: ids, source: sourceOf(seeds), tone, ...fields });
    selection.clear();
    bell('soft');
    go('work-' + w.id);
  }

  function serialFields(title) {
    if (form !== 'serial') return {};
    const ser = sers.find((x) => x.id === serialId);
    const root0 = ser.chapters[0];
    if (!root0.serialId) updateWork(root0.id, { serialId: ser.id, chapter: 1, serialTitle: root0.title });
    return { serialId: ser.id, chapter: Math.max(...ser.chapters.map((w, i) => w.chapter || i + 1)) + 1, serialTitle: ser.title || title };
  }

  async function run() {
    const p = prompt();
    controller = new AbortController();
    const live = h('p', { class: 'yumori-live', 'aria-live': 'off' });
    work.replaceChildren(
      h(
        'div',
        { class: 'brewing' },
        h('div', { class: 'yuge-steam', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')),
        h('p', { class: 'brewing-title', role: 'status' }, '湯守が仕立てています…'),
        h('p', { class: 'fine' }, '湯船に浸かって待っていても、画面を置いて待っていても。'),
        live,
        h('button', { class: 'btn btn-small btn-quiet', onclick: () => controller?.abort() }, 'やめる'),
      ),
    );
    actions.hidden = true;
    try {
      if (form === 'song') {
        const { value, via } = await craftJSON({ ...p, signal: controller.signal, effort: 'high' });
        const score = normalizeScore(value);
        if (!score) throw new Error('楽譜がうまく届きませんでした。もう一度どうぞ。');
        save({ kind: 'song', title: score.title, body: score.lyrics.join('\n'), score, via });
      } else {
        const { text, via, truncated } = await craftText({
          ...p,
          signal: controller.signal,
          effort: 'high',
          onText: (t) => (live.textContent = t.slice(-280)),
        });
        const parsed = parseTitled(text);
        save({ kind: form === 'poem' ? 'poem' : 'story', title: parsed.title, body: parsed.body + (truncated ? '\n\n（湯守の筆は、ここで止まりました）' : ''), summary: parsed.summary, via, ...serialFields(parsed.title) });
      }
    } catch (e) {
      work.replaceChildren(h('p', { class: 'error-line', role: 'alert' }, e.message || '湯守に届きませんでした。'));
      actions.hidden = false;
    } finally {
      controller = null;
    }
  }

  function localTune() {
    const score = mergedTune(seeds);
    save({ kind: 'tune', title: score.title, body: '', score, via: 'local' });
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
              const parsed = parseTitled(v);
              if (form === 'song') save({ kind: 'song', title: parsed.title, body: parsed.body, score: mergedTune(seeds), via: 'paste' });
              else save({ kind: form === 'poem' ? 'poem' : 'story', title: parsed.title, body: parsed.body, summary: parsed.summary, via: 'paste', ...serialFields(parsed.title) });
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
      h('div', { class: 'yumori-row' }, h('p', { class: 'eyebrow' }, '湯加減'), toneChips),
      lengthRow,
    ),
    h('section', { class: 'group' }, aiLine, previewBox, actions, work),
  );
  drawChoices();
  drawActions(aiMode());
  resolveAIMode().then((m) => {
    if (!controller) drawActions(m);
  });

  return () => controller?.abort();
}
