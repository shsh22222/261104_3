// 画面の進行。まつり → 速報 → 胴上げ → 号外 → まつり
import { Stage, Home, News, Toss, Quiet } from './scenes.js';
import { CHIPS, PATS, compose, greeting, honor, tidyDeed, troupeName } from './news.js';
import { QUIET, judge } from './safety.js';
import { LANDMARKS, altitudeOf } from './altitude.js';
import { drawPaper, articleText, dateLine, loadFonts } from './paper.js';
import { drawDancer, lookOf, C } from './draw.js';
import { newSeed, rng } from './rand.js';
import * as store from './store.js';
import * as sound from './sound.js';
import * as ai from './ai.js';

const $ = (id) => document.getElementById(id);
const stage = new Stage($('stage'));
const screens = ['gate', 'home', 'news', 'toss', 'paper', 'book', 'quiet'];
let home = null;
let run = 0; // 進行中の祭りの番号。画面を離れたら古い流れを捨てる
let current = null; // いま号外に出ている一件
let blobUrl = '';

function show(id) {
  for (const s of screens) $(s).hidden = s !== id;
  const h = $(id).querySelector('h1,h2');
  h?.focus({ preventScroll: true });
  $(id).scrollTop = 0;
}

// ---- まつり ----------------------------------------------------------------
// 名簿が空でも舞台がさびしくないように、もとから踊っている人たち
const FOUNDERS = [
  { id: 'f1', seed: 11, prop: null, deed: '' },
  { id: 'f2', seed: 47, prop: null, deed: '' },
  { id: 'f3', seed: 82, prop: null, deed: '' },
  { id: 'f4', seed: 135, prop: null, deed: '' },
  { id: 'f5', seed: 204, prop: null, deed: '' },
  { id: 'f6', seed: 377, prop: null, deed: '' },
];
const troupe = () => [...FOUNDERS, ...store.data().members];

function rectOf(sec) {
  return () => {
    const r = $(sec).querySelector('.space').getBoundingClientRect();
    return { top: Math.max(0, r.top) + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0), bottom: r.bottom };
  };
}

let bubbleTimer = 0;
function pat(m, x, y) {
  sound.fx('boing');
  const b = $('bubble');
  b.textContent = '';
  const s = document.createElement('small');
  s.textContent = m.id === 'hero' ? 'あなた' : m.deed ? `「${m.deed}」の阿呆` : 'もとから踊っとる阿呆';
  const line = m.id === 'hero' ? 'わたしや。えらいやろ' : PATS[Math.floor(Math.random() * PATS.length)];
  b.append(s, line);
  b.hidden = false;
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = '';
  const half = b.offsetWidth / 2 + 10;
  b.style.left = `${Math.max(half, Math.min(innerWidth - half, x))}px`;
  b.style.top = `${Math.max(b.offsetHeight + 8, y)}px`;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => (b.hidden = true), 2300);
}

function shuffleChips() {
  const list = [...CHIPS].sort(() => Math.random() - 0.5).slice(0, 9);
  $('chips').replaceChildren(
    ...list.map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t;
      b.onclick = () => {
        $('deed').value = t;
        begin(t);
      };
      return b;
    }),
  );
  $('chips').scrollLeft = 0;
}

function hello() {
  const d = store.data();
  const now = Date.now();
  $('hello').textContent = greeting({ hour: new Date().getHours(), daysAway: d.last ? store.daysBetween(d.last, now) : 0, count: d.members.length });
}

function goHome({ party = false } = {}) {
  run += 1;
  hello();
  sound.altitude(0);
  sound.play('full');
  home = new Home({ members: troupe(), rect: rectOf('home'), hour: new Date().getHours(), onPat: pat });
  $('bubble').hidden = true;
  $('deed').value = '';
  shuffleChips();
  show('home');
  stage.set(home);
  if (party) {
    home.wave();
    stage.confetti.burst(innerWidth / 2, innerHeight * 0.3, 50, 1);
  }
}

// ---- 祭りの進行 --------------------------------------------------------------
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function begin(raw) {
  const deed = tidyDeed(raw);
  if (!deed) {
    $('deed').focus();
    $('deed').placeholder = '息した、でもええよ';
    return;
  }
  const name = $('name').value.trim().slice(0, 10);
  store.save({ name });
  document.activeElement?.blur?.();
  const v = [judge(deed), judge(name)].find((x) => x !== 'ok');
  if (v) return quiet(v);

  const id = ++run;
  const seed = newSeed();
  const now = Date.now();
  const m = { id: `${now.toString(36)}${(seed % 1296).toString(36)}`, seed, at: now, name, deed, art: compose({ name, deed, seed, avoid: store.recentLines() }) };
  m.prop = m.art.prop;
  m.topic = m.art.topic;
  const writing = store.data().ai && ai.ready() ? ai.write({ name, deed }) : null;

  const skipped = await newsShow(m, id);
  if (run !== id) return;
  const result = skipped ? quickToss(seed) : await tossShow(m, id);
  if (run !== id) return;
  Object.assign(m, result);
  if (writing) {
    $('hint').textContent = 'Claude記者、執筆中……';
    $('talk').children[0].textContent = 'Claude記者';
    $('talk').children[1].textContent = 'いま、書いてます！';
    $('talk').classList.add('on');
    m.art = ai.merge(m.art, await Promise.race([writing, wait(skipped ? 15000 : 9000)]));
    if (run !== id) return;
  }
  store.addMember(m);
  store.save({ last: Date.now() });
  await paperShow(m, { fresh: true, id });
}

// 飛ばした人のぶんも、連のみんなが投げておく
function quickToss(seed) {
  const p = 4 + rng(seed).next() * 11;
  return { p, landmark: LANDMARKS[Math.floor(p + 0.12)].name, altitude: altitudeOf(p), perfect: 0 };
}

function newsShow(m, id) {
  return new Promise((done) => {
    const scene = new News({ prop: m.prop });
    show('news');
    stage.set(scene);
    sound.play('toss');
    sound.altitude(0.35);
    sound.fx('flash');
    const text = `${honor(m.name)}「${m.deed}」`;
    const talk = $('talk');
    talk.classList.remove('on');
    $('newsText').textContent = text;
    let step = -1;
    let timer = 0;
    const end = (skipped) => {
      clearTimeout(timer);
      $('newsPad').onclick = null;
      done(skipped);
    };
    const next = () => {
      clearTimeout(timer);
      if (run !== id) return end(true);
      step += 1;
      if (step >= m.art.reacts.length) return end(false);
      const r = m.art.reacts[step];
      scene.speaker(r.cast);
      talk.classList.remove('on');
      void talk.offsetWidth;
      talk.children[0].textContent = r.title;
      talk.children[1].textContent = r.line;
      talk.classList.add('on');
      sound.fx('pop');
      timer = setTimeout(next, 2100 + r.line.length * 40);
    };
    timer = setTimeout(next, 2300);
    $('newsPad').onclick = next;
    $('news').querySelector('.skip').onclick = () => end(true);
  });
}

function tossShow(m, id) {
  return new Promise((done) => {
    show('toss');
    sound.altitude(0);
    sound.shout('えらいこっちゃ！', 1.3);
    let over = false;
    const finish = (res) => {
      if (over) return;
      over = true;
      clearInterval(ticker);
      sound.altitude(0);
      done(res);
    };
    const scene = new Toss({
      stage,
      prop: m.prop,
      members: troupe(),
      onThrow: (n, grade) => {
        $('count').textContent = `胴上げ ${n}回目`;
        $('hint').textContent = n === 1 ? '輪が重なったら、押す！' : n === 5 ? 'いっけえええ！' : '';
        if (n === 5) setTimeout(() => ($('hint').textContent = ''), 1300);
        navigator.vibrate?.(grade === 'perfect' ? [30, 40, 60] : 25);
        if (grade === 'perfect') sound.shout('わっしょい！');
      },
      onLand: () => ($('hint').textContent = ''),
      onEnd: finish,
    });
    stage.set(scene);
    $('count').textContent = '胴上げ';
    $('hint').textContent = '押して、わっしょい！';
    const ticker = setInterval(() => {
      if (run !== id) return finish({});
      $('alt').textContent = scene.p < 0.02 ? '0m' : altitudeOf(scene.p);
      sound.altitude(Math.min(0.92, scene.p / 15));
    }, 60);
    const pad = $('tossPad');
    pad.onpointerdown = (e) => {
      e.preventDefault();
      scene.tap(e.clientX, e.clientY);
    };
    pad.onclick = (e) => {
      if (e.detail === 0) scene.tap(innerWidth / 2, innerHeight * 0.4); // キーボードから
    };
    $('toss').querySelector('.skip').onclick = () => finish(quickToss(m.seed));
  });
}

// ---- 号外 ------------------------------------------------------------------
async function paperShow(m, { fresh = false, id = ++run, word = '' } = {}) {
  current = m;
  const no = store.data().members.findIndex((x) => x.id === m.id) + 1;
  await loadFonts(m);
  if (run !== id) return;
  const cv = drawPaper(document.createElement('canvas'), m, no);
  const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  if (run !== id) return;
  current = { ...m, blob };
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = URL.createObjectURL(blob);
  const img = $('paperImg');
  img.src = blobUrl;
  await img.decode?.().catch(() => {});
  if (run !== id) return;
  img.alt = `号外。見出しは「${m.art.head}」。記事は下の「記事を文字で読む」にあります`;
  const total = store.data().members.length;
  $('joined').textContent = word || (fresh ? `「${m.deed}」の阿呆が、連に入りました。\n${total}人目！` : `${dateLine(m.at)}の快挙`);
  // claude.ai の中では、保存の機能が渡されたときだけ保存できる
  const canFile = !globalThis.claude || Boolean(downloads);
  $('saveBtn').hidden = !canFile;
  $('paperMsg').textContent = !canFile ? '残したい号外は、スクリーンショットでどうぞ。' : store.canSave ? '' : 'この端末にはしまえないので、残したい号外は保存してください。';
  $('dropBtn').hidden = fresh;
  $('dropBtn').textContent = 'この号外を捨てる';
  const box = $('paperText');
  box.textContent = '';
  for (const t of [m.art.head, ...articleText(m), `【${m.art.ad.label}】${m.art.ad.text}`, `編集後記：${m.art.note}`]) {
    const p = document.createElement('p');
    p.textContent = t;
    box.append(p);
  }
  const file = fileOf();
  $('shareBtn').hidden = !(file && navigator.canShare?.({ files: [file] }));
  show('paper');
  stage.set({ draw: (g, w, h) => ((g.fillStyle = C.yellow), g.fillRect(0, 0, w, h)) });
  sound.play('full');
  if (fresh) {
    sound.fx('paper');
    setTimeout(() => run === id && sound.shout(m.art.head, 1), 700);
  }
}

function fileOf() {
  try {
    return new File([current.blob], `gougai-${current.id}.png`, { type: 'image/png' });
  } catch {
    return null;
  }
}

let downloads = null;
globalThis.claude?.use?.('downloads').then(
  (d) => (downloads = d),
  () => {},
);

async function savePaper() {
  const filename = `gougai-${current.id}.png`;
  try {
    if (downloads) await downloads.save({ filename, data: current.blob });
    else {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      a.click();
    }
    $('paperMsg').textContent = '刷りたてを渡しました。';
  } catch {
    $('paperMsg').textContent = '保存できませんでした。スクリーンショットでも残せます。';
  }
}

// ---- 号外帳 ----------------------------------------------------------------
function bookShow() {
  run += 1;
  const { members, best } = store.data();
  $('bookSum').textContent = members.length
    ? `${troupeName(members.length)}、${members.length}人。胴上げの最高記録は、${best?.landmark}（${best?.altitude}）。`
    : 'まだ白紙です。息をしたなら、もう一面トップです。';
  const list = $('bookList');
  list.textContent = '';
  for (const m of [...members].reverse()) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    const cv = document.createElement('canvas');
    cv.width = 116;
    cv.height = 184;
    const g = cv.getContext('2d');
    drawDancer(g, 58, 172, 104, lookOf(rng(m.seed)), { t: 0.5, prop: m.prop });
    const box = document.createElement('div');
    const h = document.createElement('b');
    h.textContent = m.art.head;
    const s = document.createElement('span');
    s.textContent = `${honor(m.name)}「${m.deed}」`;
    const d = document.createElement('small');
    d.textContent = `${dateLine(m.at)}　${m.altitude}`;
    s.append(d);
    box.append(h, s);
    b.append(cv, box);
    b.onclick = () => paperShow(m);
    li.append(b);
    list.append(li);
  }
  $('wipe').parentElement.hidden = !members.length;
  $('wipe').textContent = 'ぜんぶ忘れる';
  show('book');
  stage.set({ draw: (g, w, h) => ((g.fillStyle = C.yellow), g.fillRect(0, 0, w, h)) });
}

// 消す前に、同じボタンでもう一度たずねる
function twice(btn, ask, act) {
  if (btn.dataset.ask) {
    delete btn.dataset.ask;
    act();
    return;
  }
  const was = btn.textContent;
  btn.dataset.ask = '1';
  btn.textContent = ask;
  setTimeout(() => {
    if (!btn.dataset.ask) return;
    delete btn.dataset.ask;
    btn.textContent = was;
  }, 4000);
}

// ---- 太鼓を止める ------------------------------------------------------------
function quiet(kind) {
  run += 1;
  sound.stop();
  stage.confetti.bits = [];
  const q = QUIET[kind];
  $('quietTitle').textContent = q.title;
  $('quietText').replaceChildren(
    ...q.lines.map((t) => {
      const p = document.createElement('p');
      p.textContent = t;
      return p;
    }),
  );
  $('quietHelp').hidden = !q.help;
  show('quiet');
  stage.set(new Quiet());
}

// ---- つなぐ -----------------------------------------------------------------
const ICON_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5"/></svg>';
function setSound(v) {
  sound.setOn(v);
  store.save({ sound: v });
  $('soundBtn').innerHTML = v ? ICON_ON : ICON_OFF;
  $('soundBtn').setAttribute('aria-pressed', String(v));
  if (v) sound.play('full');
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  begin($('deed').value);
});
$('name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    $('deed').focus();
  }
});
$('lazy').onclick = () => begin('なにもしなかった');
$('soundBtn').onclick = () => setSound(!sound.isOn());
$('bookBtn').onclick = bookShow;
$('book').querySelector('.back').onclick = () => goHome();
$('again').onclick = () => goHome({ party: true });
$('saveBtn').onclick = savePaper;
$('shareBtn').onclick = () => navigator.share({ files: [fileOf()], title: 'えらいこっちゃ新聞 号外' }).catch(() => {});
$('retoss').onclick = async () => {
  const id = ++run;
  const { blob, ...m } = current;
  void blob;
  const res = await tossShow(m, id);
  if (run !== id) return;
  // 低くなっても、記録は下げない
  const saved = store.data().members.find((x) => x.id === m.id);
  const word = res.p > m.p ? `${res.altitude}！ 記録更新で刷りなおし！` : `今回は${res.altitude}。前のほうが高いので、そっちで載せときます！`;
  if (res.p > m.p) {
    Object.assign(m, res);
    if (saved) Object.assign(saved, res);
    const best = store.data().best;
    store.save(!best || res.p > best.p ? { best: { p: res.p, landmark: res.landmark, altitude: res.altitude } } : {});
  }
  await paperShow(m, { fresh: true, id, word });
};
$('dropBtn').onclick = () =>
  twice($('dropBtn'), 'もう一度押すと捨てます', () => {
    store.removeMember(current.id);
    bookShow();
  });
$('wipe').onclick = () =>
  twice($('wipe'), 'もう一度押すと、連は解散します', () => {
    const { sound: s } = store.data();
    store.wipe();
    store.save({ sound: s });
    $('name').value = '';
    bookShow();
  });
$('quietBack').onclick = () => {
  goHome();
};
$('patPad').onpointerdown = (e) => {
  if (!home?.tap(e.clientX, e.clientY)) {
    sound.fx('tap');
    stage.confetti.burst(e.clientX, e.clientY, 14, 0.6);
  }
};
$('patPad').onclick = (e) => {
  if (e.detail === 0) home?.wave();
};
$('gateOn').onclick = () => {
  setSound(true);
  goHome({ party: true });
};
$('gateOff').onclick = () => {
  setSound(false);
  goHome({ party: true });
};

// Claude 記者（claude.ai の中だけ）
const aiNote = (on) => (on ? '書いた言葉はClaudeに送られます' : '記事を、その場で書き下ろします');
ai.connect().then((ok) => {
  $('aiRow').hidden = !ok;
  if (!ok) return;
  const on = store.data().ai;
  $('aiBtn').setAttribute('aria-pressed', String(on));
  $('aiSay').textContent = aiNote(on);
});
$('aiBtn').onclick = async () => {
  if (store.data().ai) {
    store.save({ ai: false });
    $('aiBtn').setAttribute('aria-pressed', 'false');
    $('aiSay').textContent = aiNote(false);
    return;
  }
  $('aiBtn').disabled = true;
  $('aiSay').textContent = '記者を呼んでいます……';
  const line = await ai.hire();
  $('aiBtn').disabled = false;
  store.save({ ai: Boolean(line) });
  $('aiBtn').setAttribute('aria-pressed', String(Boolean(line)));
  $('aiSay').textContent = line ? `「${line}」${aiNote(true)}` : '来られませんでした。編集部の阿呆が書きます';
};

document.addEventListener('visibilitychange', () => {
  stage.hidden = document.hidden;
  if (document.hidden) sound.sleep();
  else {
    sound.wakeUp();
    if (!$('home').hidden) hello();
  }
});

// 音を出す設定の人は、最初に触れたところで鳴りはじめる（自動再生は、端末が許さない）
addEventListener(
  'pointerup',
  () => {
    if (store.data().sound && !$('quiet').offsetParent) sound.play('full');
  },
  { once: true },
);

function start(kept) {
  const d = store.data();
  $('name').value = d.name || '';
  hello();
  if (d.sound === null) {
    home = new Home({ members: troupe(), rect: rectOf('gate'), hour: new Date().getHours(), onPat: () => {} });
    show('gate');
    stage.set(home);
  } else {
    sound.setOn(false);
    setSound(d.sound);
    goHome();
  }
  if (kept?.deed) $('deed').value = kept.deed;
  if (!d.last) store.save({ last: Date.now() });
}

const hot = globalThis.claude?.hot;
hot?.snapshot?.(() => ({ deed: $('deed').value }));
if (hot?.ready) hot.ready(start);
else start(hot?.data);

// 提灯の題字は、字が届いたら自然に差しかわる
document.fonts?.load?.('40px "Dela Gothic One"', 'えらいこっちゃ').catch(() => {});

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !globalThis.claude) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
