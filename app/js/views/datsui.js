// #datsui 脱衣所。湯に入る前に、考えごとを脱いでいく。番頭（AI）が仕分けて段取りを添え、木札の鍵をかける。
// 預けたものは、選んだ時刻に必ず戻る（しまい込みは回避になるから）。番頭はカウンセラーではない。

import { h, header, ICONS, toast, fill } from '../ui.js';
import { go } from '../nav.js';
import { get, addLocker, removeLocker, updateLocker, returnedLocker } from '../store.js';
import { bell, haptic } from '../audio.js';
import { micButton } from '../voice.js';
import { aiMode, resolveAIMode, craftJSON } from '../ai.js';
import { buildBantoPrompt, normalizeBanto } from '../lib/prompts.js';
import { dueTime, mdhm } from '../lib/day.js';

const WHEN = [
  ['after', '湯上がりに'],
  ['tonight', '今夜'],
  ['morning', '明日の朝'],
];

const KIND = {
  ai: '番頭が下ごしらえ',
  later: 'あとで自分で',
  let: 'いまは手放せる',
};

function kifuda(l) {
  return h('span', { class: 'kifuda', 'aria-label': `木札 ${l.no}番` }, l.no);
}

function lockerCard(l, { returned, rerender }) {
  const body = h(
    'div',
    { class: 'locker-body' },
    l.memo ? h('p', { class: 'locker-memo' }, l.memo) : null,
    l.step ? h('p', { class: 'locker-step' }, h('span', { class: 'eyebrow' }, '次の一歩'), l.step) : null,
  );
  return h(
    'li',
    { class: 'locker-card' + (returned ? ' is-back' : '') },
    h('div', { class: 'locker-head' }, kifuda(l), h('div', { class: 'locker-text' }, h('strong', null, l.text), h('span', { class: 'locker-meta' }, `${KIND[l.kind] || ''}${returned ? '' : ` ・ ${mdhm(l.due)} に戻ります`}`))),
    returned || l.memo || l.step ? body : null,
    h(
      'div',
      { class: 'locker-actions' },
      h(
        'button',
        {
          class: 'btn btn-small',
          onclick: () => {
            removeLocker(l.id);
            haptic(12);
            toast('済みました。鍵をお返しします。');
            rerender();
          },
        },
        '済んだ',
      ),
      returned
        ? h(
            'button',
            {
              class: 'btn btn-small btn-quiet',
              onclick: () => {
                updateLocker(l.id, { due: dueTime('morning') });
                toast('明日の朝まで、もう一度お預かりします。');
                rerender();
              },
            },
            'また預ける（明日の朝）',
          )
        : null,
    ),
  );
}

export function datsuiView(root) {
  root.append(
    header('脱衣所', '湯に入る前に、考えごとを脱いでいきましょう。番頭がお預かりします。', h('button', { class: 'icon-btn', 'aria-label': '湯船に戻る', onclick: () => go('home'), svg: ICONS.close })),
  );
  const page = h('div', { class: 'page datsui' });
  root.append(page);
  let controller = null;

  function render() {
    const back = returnedLocker();
    const kept = get().locker.filter((l) => !back.includes(l));
    fill(
      page,
      back.length ? h('section', { class: 'group' }, h('h2', { class: 'group-title' }, '戻ってきた預かりもの'), h('ul', { class: 'locker-list' }, back.map((l) => lockerCard(l, { returned: true, rerender: render })))) : null,
      form(),
      kept.length ? h('section', { class: 'group' }, h('h2', { class: 'group-title' }, '貴重品ロッカー', h('span', { class: 'group-note' }, '選んだ時刻に、ここへ戻ります')), h('ul', { class: 'locker-list' }, kept.map((l) => lockerCard(l, { returned: false, rerender: render })))) : null,
      h('p', { class: 'fine pad' }, '番頭は、段取りを添えて預かるだけです。カウンセラーではなく、診断や治療はしません。命や安全に関わること、重い悩みは、身近な人や専門家に。'),
    );
  }

  function form() {
    const ta = h('textarea', {
      id: 'datsui-text',
      class: 'field-text',
      rows: '4',
      placeholder: '一行に一つ。\n例: 明日の会議の資料が不安\n例: 牛乳を買う\n例: あの返事、どう思われたかな',
      'aria-label': '脱いでいく考えごと（一行に一つ）',
    });
    const partial = h('p', { class: 'mic-partial', 'aria-live': 'polite' });
    const mic = micButton({
      onPartial: (t) => (partial.textContent = t),
      onFinal: (t) => {
        partial.textContent = '';
        ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + t.trim();
      },
    });
    let when = 'tonight';
    const whenChips = WHEN.map(([id, label]) =>
      h(
        'button',
        {
          class: 'chip' + (id === when ? ' is-on' : ''),
          'aria-pressed': String(id === when),
          type: 'button',
          onclick: (e) => {
            when = id;
            whenChips.forEach((c) => {
              const on = c === e.currentTarget;
              c.classList.toggle('is-on', on);
              c.setAttribute('aria-pressed', String(on));
            });
          },
        },
        label,
      ),
    );
    const preview = h('pre', { class: 'send-preview' });
    const previewBox = h('details', { class: 'send-box', hidden: true }, h('summary', null, '番頭（AI）に送られる文面を見る'), preview);
    const status = h('p', { class: 'ai-line' });
    const aiBtn = h('button', { class: 'btn btn-primary', id: 'datsui-ai', hidden: true, onclick: () => submit(true) }, '番頭に預ける');
    const plainBtn = h('button', { class: 'btn btn-quiet', id: 'datsui-plain', onclick: () => submit(false) }, '黙って預ける');

    const lines = () =>
      ta.value
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 8);
    const refreshPreview = () => {
      const p = buildBantoPrompt(lines().length ? lines() : ['（ここに書いたことが入ります）']);
      preview.textContent = `${p.system}\n\n---\n\n${p.user}`;
    };
    ta.addEventListener('input', refreshPreview);
    refreshPreview();

    resolveAIMode().then((mode) => {
      if (mode === 'none') {
        status.textContent = 'AIの番頭はお休み中です（帳場で API キーを置くと、仕分けと段取りを添えてくれます）。黙って預けても、選んだ時刻に戻ります。';
        plainBtn.classList.replace('btn-quiet', 'btn-primary');
      } else {
        status.textContent = mode === 'artifact' ? 'この場の Claude が番頭を務めます。仕分けて、段取りを添えます。' : 'あなたの API キーで、Claude が番頭を務めます。仕分けて、段取りを添えます。';
        aiBtn.hidden = false;
        previewBox.hidden = false;
      }
    });

    async function submit(useAI) {
      const items = lines();
      if (!items.length) {
        toast('脱いでいくものを、一行ずつ書いてください。');
        ta.focus();
        return;
      }
      mic._stop?.();
      const due = dueTime(when);
      let sorted = { items: items.map(() => ({ kind: 'later', memo: '', step: '' })), word: '' };
      if (useAI && aiMode() !== 'none') {
        aiBtn.disabled = plainBtn.disabled = true;
        aiBtn.textContent = '番頭が仕分けています…';
        controller = new AbortController();
        try {
          const p = buildBantoPrompt(items);
          const { value } = await craftJSON({ ...p, signal: controller.signal, effort: 'low' });
          sorted = normalizeBanto(value, items.length);
        } catch (e) {
          toast(`${e.message || '番頭に届きませんでした。'} 黙ってお預かりします。`);
        } finally {
          controller = null;
        }
      }
      const added = addLocker(
        items.map((text, i) => ({ text, ...sorted.items[i] })),
        due,
      );
      bell('soft');
      haptic([10, 40, 10]);
      done(added, sorted.word, due);
    }

    return h(
      'section',
      { class: 'group datsui-form' },
      h('h2', { class: 'group-title' }, '脱いでいくもの', h('span', { class: 'group-note' }, '気がかり、段取り、予測、不安')),
      ta,
      h('div', { class: 'mic-row' }, mic, partial),
      h('p', { class: 'eyebrow' }, 'いつ返しましょう'),
      h('div', { class: 'chips' }, whenChips),
      status,
      previewBox,
      h('div', { class: 'datsui-actions' }, aiBtn, plainBtn),
    );
  }

  function done(added, word, due) {
    page.replaceChildren(
      h(
        'section',
        { class: 'datsui-done' },
        h('div', { class: 'kifuda-row', 'aria-hidden': 'true' }, added.map((l) => kifuda(l))),
        h('h2', { class: 'datsui-done-title', tabindex: '-1' }, `木札 ${added.map((l) => `${l.no}番`).join('・')}。`),
        h('p', { class: 'datsui-done-lead' }, word || 'たしかに、お預かりしました。'),
        h('p', { class: 'fine' }, `${mdhm(due)} に、ここへ戻ります。それまでは、湯へ。`),
        h(
          'ul',
          { class: 'locker-list' },
          added.filter((l) => l.memo || l.step).map((l) => lockerCard(l, { returned: false, rerender: render })),
        ),
        h('div', { class: 'exit-actions' }, h('button', { class: 'btn btn-primary', id: 'datsui-go', onclick: () => go('home') }, '湯へ'), h('button', { class: 'btn btn-quiet', onclick: render }, '脱衣所に戻る')),
      ),
    );
    page.querySelector('h2')?.focus({ preventScroll: true });
  }

  render();
  return () => controller?.abort();
}
