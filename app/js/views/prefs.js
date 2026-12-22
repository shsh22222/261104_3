// #prefs 帳場。宿のしつらえと、湯守・番頭（AI）の置き方。

import { h, header, ICONS, toast, saveFile, savedToast } from '../ui.js';
import { go } from '../nav.js';
import { settings, setSetting, exportJSON, importBackup, isUnsaved, resetAll, getKey, setKey } from '../store.js';
import { readBackup } from '../lib/backup.js';
import { cancelCraft } from '../craft.js';
import { bell, canSpeak, speak, unlockAudio } from '../audio.js';
import { applyTheme } from '../theme.js';
import { PACES } from './breath.js';
import { ENTRIES, KOUNOU, MANNERS } from '../content.js';
import { MODELS, aiMode, resolveAIMode } from '../ai.js';

function toggle(id, label, key, note, after) {
  const input = h('input', {
    type: 'checkbox',
    id,
    checked: !!settings()[key],
    onchange: (e) => {
      setSetting(key, e.target.checked);
      after?.(e.target.checked);
    },
  });
  return h('label', { class: 'pref', for: id }, h('span', { class: 'pref-text' }, h('span', { class: 'pref-label' }, label), note ? h('span', { class: 'pref-note' }, note) : null), input);
}

function choice(id, label, key, options, after, note) {
  const sel = h(
    'select',
    {
      id,
      onchange: (e) => {
        const raw = e.target.value;
        const v = typeof options[0][0] === 'number' ? Number(raw) : raw;
        setSetting(key, v);
        after?.(v);
      },
    },
    options.map(([v, t]) => h('option', { value: v, selected: settings()[key] === v }, t)),
  );
  return h('label', { class: 'pref', for: id }, h('span', { class: 'pref-text' }, h('span', { class: 'pref-label' }, label), note ? h('span', { class: 'pref-note' }, note) : null), sel);
}

function maskKey(k) {
  return k.length > 14 ? `${k.slice(0, 10)}…${k.slice(-4)}` : '設定済み';
}

/** 湯守と番頭（AI）の置き方。 */
function aiSection() {
  const box = h('section', { class: 'group', id: 'pf-ai' });
  const status = h('p', { class: 'ai-line' });

  function draw() {
    const mode = aiMode();
    status.textContent =
      mode === 'artifact' ? 'いまは、この場の Claude が湯守と番頭を務めています。鍵は要りません。' : mode === 'key' ? `あなたの API キー（${maskKey(getKey())}）で、Claude が湯守と番頭を務めます。` : 'いまは AI の湯守がいません。頼み書きを Claude のアプリへ持っていくことはできます。';
    const rows = [];
    if (!window.__MA_PREVIEW) {
      const input = h('input', { type: 'password', id: 'pf-key', autocomplete: 'off', spellcheck: 'false', placeholder: 'sk-ant-…', 'aria-label': 'Anthropic API キー' });
      rows.push(
        h(
          'div',
          { class: 'key-row' },
          input,
          h(
            'button',
            {
              class: 'btn btn-small',
              id: 'pf-key-save',
              onclick: () => {
                const v = input.value.trim();
                if (!v) {
                  toast('API キーを入れてください。');
                  return;
                }
                if (!/^sk-ant-/.test(v)) toast('Anthropic の API キーは、ふつう sk-ant- で始まります。このまま置いておきます。');
                setKey(v);
                input.value = '';
                draw();
              },
            },
            getKey() ? '置き換える' : '置く',
          ),
        ),
      );
      if (getKey())
        rows.push(
          h(
            'button',
            {
              class: 'btn btn-small btn-quiet',
              id: 'pf-key-clear',
              onclick: () => {
                setKey('');
                toast('鍵を外しました。');
                draw();
              },
            },
            '鍵を外す',
          ),
        );
      rows.push(
        h(
          'div',
          { class: 'prefs' },
          choice(
            'pf-model',
            '湯守のモデル',
            'aiModel',
            MODELS.map((m) => [m.id, m.label]),
          ),
        ),
        h(
          'ul',
          { class: 'fine-list' },
          h('li', null, '鍵は、この端末の中だけに置きます。宿帳の書き出しにも含めません。'),
          h('li', null, '頼むときに送るのは、選んだ湯の花と、脱衣所に書いた言葉だけ。送る前に、文面をそのまま見せます。'),
          h('li', null, '選んだモデルが安全上の理由で断ったときは、Anthropic のサーバー側で、代わりのモデルが応えることがあります（フォールバック）。混み合っているときに切り替わる仕組みではありません。'),
          h('li', null, '利用料金は、鍵の持ち主の Anthropic アカウントにかかります。'),
          h('li', null, '共用の端末には、鍵を置かないでください。'),
        ),
      );
    } else {
      rows.push(h('p', { class: 'fine' }, 'このプレビューでは、その場の Claude が湯守を務めます。API キーは、ホーム画面に置いた「ゆ」で設定できます。'));
    }
    box.replaceChildren(h('h2', { class: 'group-title' }, '湯守と番頭', h('span', { class: 'group-note' }, 'AI は裏方。話しかけません')), status, ...rows);
  }
  draw();
  resolveAIMode().then(draw);
  return box;
}

export function prefsView(root) {
  root.append(header('帳場', '宿のしつらえを、整えます。', h('button', { class: 'icon-btn', 'aria-label': '湯船に戻る', onclick: () => go('home'), svg: ICONS.close })));

  const vol = h('input', {
    type: 'range',
    id: 'pf-volume',
    min: '0',
    max: '1',
    step: '0.05',
    value: String(settings().volume),
    onchange: (e) => {
      setSetting('volume', Number(e.target.value));
      unlockAudio();
      bell('soft');
    },
  });

  const fileIn = h('input', {
    type: 'file',
    id: 'pf-import-file',
    accept: '.json,application/json',
    hidden: true,
    'aria-label': '書き出した宿帳',
    onchange: async () => {
      const f = fileIn.files?.[0];
      fileIn.value = '';
      if (!f) return;
      const b = readBackup(await f.text().catch(() => ''));
      if (!b) {
        toast('「ゆ」の宿帳ではないようです。書き出した yu-export.json を選んでください。');
        return;
      }
      importBackup(b);
      toast('宿帳を戻しました。いまあるものは、そのままです。');
    },
  });
  const confirmBox = h('div', { class: 'confirm', hidden: true });
  const exportOut = h('pre', { class: 'export', hidden: true });

  root.append(
    aiSection(),
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, '体と呼吸'),
      h(
        'div',
        { class: 'prefs' },
        choice('pf-entry', '湯に入る入口', 'bodyEntry', ENTRIES.map((e) => [e.id, e.label])),
        choice('pf-pace', '呼吸の速さ', 'breathPace', Object.entries(PACES).map(([k, v]) => [k, v.label])),
      ),
    ),
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, '音と声'),
      h(
        'div',
        { class: 'prefs' },
        toggle('pf-bell', '鐘の音', 'bell', 'マナーモードでは鳴らない端末があります'),
        toggle('pf-yuoto', '湯の音', 'yuOto', '指を置いて浸かっているあいだだけ、小さく鳴ります'),
        h('label', { class: 'pref', for: 'pf-volume' }, h('span', { class: 'pref-text' }, h('span', { class: 'pref-label' }, '音量')), vol),
        h('div', { class: 'pref' }, h('span', { class: 'pref-text' }, h('span', { class: 'pref-label' }, '鐘を試す')), h('button', { class: 'btn btn-small btn-quiet', onclick: () => (unlockAudio(), bell('bowl')) }, '鳴らす')),
        toggle('pf-voice', '声のガイド', 'voice', canSpeak() ? '端末の読み上げ機能を使います' : 'この端末では使えません'),
        choice('pf-rate', '声の速さ', 'voiceRate', [[0.75, 'ゆっくり'], [0.9, 'ふつう'], [1.05, 'すこし速く']], () => speak('いい湯ですね。')),
        toggle('pf-haptics', '振動', 'haptics', '対応する端末（主にAndroid）のみ'),
      ),
    ),
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, 'しつらえ'),
      h(
        'div',
        { class: 'prefs' },
        choice('pf-theme', '明かり', 'theme', [['auto', '端末に合わせる'], ['dark', '夜'], ['light', '朝']], applyTheme),
        toggle('pf-noren', 'のれん', 'noren', 'しばらくぶりに開いたとき、のれんをくぐってから入ります'),
        choice('pf-cool', '湯冷めのお知らせ', 'coolMin', [[0, '出さない'], [3, '3分'], [4, '4分'], [6, '6分'], [10, '10分']], null, '一覧の画面に長くいると、そっと上がりどきを知らせます'),
        toggle('pf-vertical', '小説を縦書きで読む', 'vertical'),
        toggle('pf-minimal', '湯船だけにする', 'minimal', 'ホームを湯船と季節湯だけにします。慣れてきたら、こちらへ。'),
      ),
    ),
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, '夜空'),
      h(
        'div',
        { class: 'prefs' },
        choice('pf-fade', '星が消えるまで', 'fadeDays', [[1, '1日'], [7, '7日'], [30, '30日']]),
        toggle('pf-counts', '星の数を表示する', 'showCounts', '既定では数えません'),
      ),
    ),
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, '宿帳', h('span', { class: 'group-note' }, 'すべてこの端末の中だけにあります')),
      isUnsaved() ? h('p', { class: 'error-line', role: 'alert' }, 'いま、宿帳に書き込めていません。書き出して、控えを取ってください。') : null,
      h('p', { class: 'fine' }, '機種を替えるときや、ブラウザの記録を消す前に、書き出しておいてください。新しい端末で「戻す」と、湯の花と作品が帰ってきます。'),
      h(
        'div',
        { class: 'daily-actions' },
        h(
          'button',
          {
            class: 'btn btn-quiet',
            onclick: async () => {
              const json = exportJSON();
              exportOut.textContent = json;
              exportOut.hidden = false;
              savedToast(await saveFile('yu-export.json', json), '宿帳を書き出しました。');
            },
          },
          '書き出す',
        ),
        h('button', { class: 'btn btn-quiet', id: 'pf-import', onclick: () => fileIn.click() }, '戻す'),
        fileIn,
        h(
          'button',
          {
            class: 'btn btn-quiet btn-danger',
            onclick: () => {
              confirmBox.hidden = false;
              confirmBox.replaceChildren(
                h('p', null, '湯の花、作品、預かりもの、星、設定、API キーをすべて消します。元に戻せません。'),
                h(
                  'div',
                  { class: 'daily-actions' },
                  h('button', { class: 'btn btn-quiet', onclick: () => (confirmBox.hidden = true) }, 'やめる'),
                  h(
                    'button',
                    {
                      class: 'btn btn-danger-solid',
                      onclick: () => {
                        cancelCraft();
                        resetAll();
                        applyTheme();
                        toast('すべて消去しました');
                        go('home');
                      },
                    },
                    '消去する',
                  ),
                ),
              );
            },
          },
          'すべて消去',
        ),
      ),
      confirmBox,
      exportOut,
    ),
    h(
      'section',
      { class: 'group kounou' },
      h('h2', { class: 'group-title' }, '効能書き'),
      h('dl', { class: 'kounou-list' }, h('dt', null, '泉質'), h('dd', null, KOUNOU.spring), h('dt', null, '適応症'), h('dd', null, KOUNOU.indications.join('、')), h('dt', null, '禁忌症'), h('dd', null, KOUNOU.contra)),
      h('p', { class: 'fine' }, '※ 冗談まじりの看板です。医療上の効果をうたうものではありません。'),
    ),
    h(
      'section',
      { class: 'group' },
      h('h2', { class: 'group-title' }, '入浴の心得'),
      h('ol', { class: 'manners' }, MANNERS.map(([t, n]) => h('li', null, h('strong', null, t), h('span', null, n)))),
    ),
    h(
      'section',
      { class: 'group note-block' },
      h('h2', { class: 'group-title' }, 'この宿について'),
      h('p', { class: 'body-text' }, '「ゆ」は、スマホを温泉にするアプリです。湯に浸かるように体を味わい、湧いたイメージをすくい、AIの湯守に作品へ仕立ててもらう。アカウントも解析もありません。AIに頼むときだけ、選んだものを、見せてから送ります。'),
      h('p', { class: 'body-text' }, 'ワークの一部はエックハルト・トールの教えに着想を得ていますが、トール氏および関係団体とは関係のない非公式のアプリです。教えの要約はすべて私たちの言葉による解釈です。'),
      h(
        'div',
        { class: 'daily-actions' },
        h('button', { class: 'btn btn-quiet', onclick: () => go('shitaku') }, '宿入りの支度'),
        h('button', { class: 'btn btn-quiet', onclick: () => go('learn') }, '教えの地図'),
        h('button', { class: 'btn btn-quiet', onclick: () => go('sky') }, '夜空'),
        h('button', { class: 'btn btn-quiet', onclick: () => go('welcome') }, 'はじめの体験'),
      ),
    ),
  );
}
