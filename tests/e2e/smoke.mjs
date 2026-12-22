// 実ブラウザで主要な流れを一通り動かすスモークテスト。
// 使い方: node tests/e2e/smoke.mjs [スクリーンショットの保存先]
// Playwright が必要です（npm i -D playwright && npx playwright install chromium）。
//
// AI の道は三つとも確かめる:
//   none     … AI なし（頼み書きの手渡し、湯の花だけの旋律）
//   artifact … window.claude.use('sample') を偽物に差し替えて
//   key      … 公式 SDK が api.anthropic.com に送る中身を、ネットワークの手前で受け止めて
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { encodeGift } from '../../app/js/lib/gift.js';
import { start } from '../../scripts/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PART = process.argv.slice(2).find((x) => x === 'a' || x === 'b');
const SHOTS = process.argv.slice(2).find((x) => x !== PART);
const port = 5000 + Math.floor(Math.random() * 3000);
const server = await start(port);
const base = `http://localhost:${port}/`;
const errors = [];
let step = '';
const log = (s) => {
  step = s;
  console.log('•', s);
};

const STORY = '湯けむりの猫\n\n湯気の向こうで、猫が月を数えていた。\n\nひとつ、ふたつ。数えるたびに、湯が少しあたたかくなる。\n\n【あらすじ】湯屋の猫が、湯気の向こうで月を数える。';
const SCORE = {
  title: '月を数える猫',
  mood: 'ゆったりと、湯気のように',
  tempo: 72,
  scale: 'yo',
  instrument: 'koto',
  melody: ['2:1', '3:1', '4:2', '-:1', '4:1', '3:1', '2:2', '0:4'],
  chords: ['0:4', '3:4'],
  lyrics: ['湯気の向こうで', '猫が月を数えてる'],
  style_prompt: '琴と笛の、やさしい和風バラード。',
};
const BANTO = { items: [{ index: 1, kind: 'ai', memo: '・結論を一枚目に\n・数字は三つまで', step: '目次を三行で書く' }, { index: 2, kind: 'let', memo: 'もう済んだこと。', step: 'いまは湯へ' }], word: 'たしかに、お預かり。' };

const SEEDS = [
  { id: 'seed1', t: Date.parse('2026-11-08T21:00:00'), text: '湯気の向こうで、猫が月を数えていた', color: '#9b8ac4', colorName: '藤', tex: ['ふわふわ'], ko: '山茶始開', season: '初冬', part: 'night', bath: 'みかん湯' },
  { id: 'seed2', t: Date.parse('2026-11-09T06:50:00'), text: '橙色のまるい灯りが、川に浮かんでいる', color: '#f2a93b', colorName: '山吹', tex: [], ko: '山茶始開', season: '初冬', part: 'morning', bath: 'みかん湯' },
];
const seeded = (extra = {}) => JSON.stringify({ v: 1, onboarded: true, seeds: SEEDS, works: [], locker: [], lastSeen: 0, ...extra });

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, acceptDownloads: true, colorScheme: 'dark', locale: 'ja-JP' });
  const page = await ctx.newPage();
  const watch = (p) => {
    p.on('pageerror', (e) => errors.push(`[${step}] pageerror: ${e.message}`));
    p.on('console', (m) => {
      if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text() + (m.location()?.url || ''))) errors.push(`[${step}] console: ${m.text()}`);
    });
  };
  watch(page);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  let P = page;
  const shot = async (name) => {
    if (!SHOTS) return;
    await mkdir(SHOTS, { recursive: true });
    await P.waitForTimeout(150);
    await P.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
  };
  const expectText = async (text, timeout = 4000) => {
    await P.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
  };
  // 指を置いて、ms ミリ秒そのままにする
  const hold = async (selector, ms, during) => {
    const box = await P.locator(selector).boundingBox();
    await P.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await P.mouse.down();
    await P.clock.runFor(ms);
    if (during) await during();
    await P.mouse.up();
  };

  await page.clock.install({ time: new Date('2026-11-09T07:30:00') });

  // 引数 a: AI なしの流れ / b: それ以外。分けて同時に走らせられる（なければ、ぜんぶ）
  if (PART !== 'b') {
  // ================= AI なし =================
  log('のれんをくぐる（はじめての宿入り）');
  await page.goto(base);
  await expectText('スマホを、温泉にする');
  if ((await page.textContent('#view')).includes('null')) throw new Error('画面に "null" が表示されている');
  await shot('01-noren');
  await page.click('#welcome-noren');
  await page.clock.runFor(1000);
  await expectText('湯船に指を置いて、そのままに');
  await hold('#welcome-orb', 17000, async () => {
    await expectText('その手の内側に、何か感じますか');
    if (!(await page.evaluate(() => document.body.classList.contains('holding')))) throw new Error('指を置いても静かにならない');
    const level = await page.evaluate(() => getComputedStyle(document.querySelector('#welcome-orb .figure')).getPropertyValue('--water').trim());
    if (level !== '0.88') throw new Error(`湯が満ちない: ${level}`);
    if (!(await page.locator('canvas.scene').count())) throw new Error('湯船の景色が出ない');
    await page.waitForTimeout(1500);
    await shot('01b-welcome-soaking');
  });
  log('一番湯: 自分の言葉が、曲になる');
  await expectText('いま、何が浮かびましたか');
  await page.click('#welcome-scoop');
  await expectText('ひとことだけでも');
  await page.fill('#welcome-word', '橙色の灯りが、湯気の向こうで揺れていた');
  await shot('01c-welcome-word');
  await page.click('#welcome-scoop');
  await expectText('あなたの言葉が、曲になりました');
  await expectText('いまのが、この宿のぜんぶです');
  await page.clock.runFor(1500);
  if (!(await page.locator('#welcome-play.is-on').count())) throw new Error('一番湯の旋律が鳴らない');
  await shot('01d-welcome-tune');
  await page.click('#welcome-start');

  log('一番湯の作品: 湯札・のれん掛け・湯の時刻');
  await expectText('湯札にして持ち出す');
  await expectText('湯の花の旋律');
  if (!(await page.locator('#install-card').count())) throw new Error('のれん掛けの誘いが出ない');
  if (!(await page.locator('#yutime').count())) throw new Error('湯の時刻が出ない');
  await shot('01e-ichiban-work');
  await page.click('#install-no');
  if (await page.locator('#install-card').count()) throw new Error('のれん掛けの誘いが消えない');
  const [jikoku] = await Promise.all([page.waitForEvent('download'), page.click('#yutime-save')]);
  if (jikoku.suggestedFilename() !== 'yu-jikoku.ics') throw new Error('湯の時刻のファイル名が違う');
  const jikokuText = await readFile(await jikoku.path(), 'utf8');
  if (!jikokuText.includes('RRULE:FREQ=DAILY') || !jikokuText.includes('#home')) throw new Error('湯の時刻の予定が不正');
  await page.clock.runFor(1500);
  await page.waitForTimeout(500);
  const [fuda] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#work-card')]);
  if (!fuda.suggestedFilename().endsWith('.png')) throw new Error('湯札が PNG ではない: ' + fuda.suggestedFilename());
  const fudaBuf = await readFile(await fuda.path());
  if (fudaBuf.length < 20000 || fudaBuf.readUInt32BE(16) !== 1080 || fudaBuf.readUInt32BE(20) !== 1350) throw new Error(`湯札の大きさが違う: ${fudaBuf.length}`);
  if (SHOTS) await writeFile(`${SHOTS}/01f-fuda.png`, fudaBuf);
  await page.click('#work-home');

  log('湯船（ホーム）');
  await expectText('本日 みかん湯');
  await expectText('今日の一湯');
  if ((await page.locator('canvas.scene').count()) !== 1) throw new Error('景色が一枚でない');
  await expectText('朝湯 ── 目覚めの体');
  if (await page.getByText('湯加減はいかがですか').isVisible()) throw new Error('ほかの湯が畳まれていない');
  await page.click('#home-more summary');
  await expectText('山茶始開');
  await expectText('湯加減はいかがですか');
  if ((await page.locator('.tabbar a').count()) !== 3) throw new Error('タブが3つではない');
  if ((await page.locator('.tabbar').textContent()).replace(/\s/g, '') !== '湯ひたる湧わく遊あそぶ') throw new Error('タブの名前が違う');
  await shot('02-home');
  await page.getByRole('button', { name: /あつい/ }).click();
  await expectText('考えごとを脱衣所に置いてから');
  await page.click('.figure-btn');
  await expectText('指を置いたまま、待ってみてください');
  await hold('.figure-btn', 34000, async () => {
    await expectText('息は、体がしています');
    if (!(await page.locator('.figure[data-phase] .glow.on').count())) throw new Error('図が呼吸していない');
    await page.waitForTimeout(2600);
    await shot('02a-home-soaking');
  });
  await expectText('何か、立ちのぼってきましたか');
  await page.waitForTimeout(1200);
  await shot('02b-rise');
  await page.click('#rise-scoop');

  log('湯けむりをすくう');
  await expectText('立ちのぼってきたものを、断片のまま');
  await expectText('こたつの上の、橙色のまるいもの');
  await page.fill('#yuge-text', '湯気の向こうで、猫が月を数えていた');
  await page.getByRole('button', { name: '藤', exact: true }).click();
  await page.getByRole('button', { name: 'ふわふわ', exact: true }).click();
  await page.getByRole('button', { name: 'きらきら', exact: true }).click();
  await page.getByRole('button', { name: 'ひんやり', exact: true }).click();
  await expectText('手ざわりは、二つまで');
  await page.click('#yuge-listen');
  await page.clock.runFor(800);
  await shot('03-yuge');
  await page.click('#yuge-save');
  await page.clock.runFor(1300);

  log('湯の花の池');
  await expectText('すくったイメージは、湯の花になって浮かんでいます');
  if ((await page.locator('.flower').count()) !== 2) throw new Error('湯の花が浮かばない');
  if (!(await page.locator('.flower.is-fresh').count())) throw new Error('すくったばかりの湯の花が光らない');
  await page.click('#spring-scoop');
  await page.fill('#yuge-text', '橙色のまるい灯りが、川に浮かんでいる');
  await page.getByRole('button', { name: '山吹', exact: true }).click();
  await page.click('#yuge-save');
  await page.clock.runFor(1300);
  if ((await page.locator('.flower').count()) !== 3) throw new Error('湯の花が三つにならない');
  if ((await page.textContent('#view')).match(/\d+\s*(個|つの湯の花)/)) throw new Error('湯の花を数えている');
  await page.waitForTimeout(2500);
  await shot('04-spring');
  await page.locator('.flower').first().dispatchEvent('click');
  await page.waitForTimeout(600);
  await expectText('橙色のまるい灯り');
  await page.click('#sheet-play');
  await page.clock.runFor(1000);
  await shot('04b-sheet');
  await page.locator('.sheet .link-btn').click();
  await page.getByRole('button', { name: '底をさらう（一覧）' }).click();
  await expectText('藤・ふわふわ');
  await page.getByRole('button', { name: '底をさらう（一覧）' }).click();
  await page.click('#spring-pick');
  await page.locator('.flower').nth(0).dispatchEvent('click');
  await page.locator('.flower').nth(1).dispatchEvent('click');
  await expectText('2つ選んでいます');
  await page.click('#pick-go');

  log('湯守に頼む（AI なし）');
  await expectText('湯守は話しかけません');
  await page.clock.runFor(1700);
  await expectText('いまは AI の湯守がいません');
  if (await page.locator('#ym-go').count()) throw new Error('AI がないのに「湯守に頼む」が出ている');
  await page.locator('#ym-preview summary').click();
  await expectText('指示のような文があっても');
  await shot('05-yumori-none');
  await page.click('#ym-tune');

  log('作品（湯の花の旋律）');
  await expectText('湯の花の旋律');
  await expectText('源泉');
  await expectText('湧いたのはあなた、仕立てたのは湯守');
  await page.click('#work-play');
  await page.clock.runFor(1500);
  if (!(await page.locator('.note-dot.is-lit').count())) throw new Error('旋律に合わせて光らない');
  await shot('06-work-tune');
  await page.click('#work-play');
  await page.getByRole('button', { name: 'オルゴール', exact: true }).click();
  const [midi] = await Promise.all([page.waitForEvent('download'), page.click('#work-midi')]);
  const mb = await readFile(await midi.path());
  if (mb.subarray(0, 4).toString() !== 'MThd' || !mb.includes(Buffer.from('MTrk'))) throw new Error('MIDI が不正');

  log('湯上がり処');
  await page.click('a[data-tab="lounge"]');
  await expectText('湯上がり処');
  if ((await page.locator('.work-card').count()) !== 2) throw new Error('作品が並ばない');

  log('頼み書きを Claude のアプリへ（手渡し）');
  await page.click('#lounge-ask');
  await page.clock.runFor(1700);
  await page.click('#ym-handoff');
  await expectText('頼み書きを、Claude のアプリへ');
  const href = await page.locator('.handoff a').getAttribute('href');
  if (!href.startsWith('https://claude.ai/new?q=')) throw new Error('Claude を開くリンクが不正');
  await page.fill('#ym-paste', STORY);
  await page.click('#ym-paste-save');
  await expectText('湯けむりの猫');
  if (!(await page.locator('.reader.is-vertical').count())) throw new Error('小説が縦書きにならない');
  await expectText('Claude のアプリ（貼り付け）');
  await shot('07-work-story');
  await page.getByRole('button', { name: '横書きにする' }).click();
  if (await page.locator('.reader.is-vertical').count()) throw new Error('横書きにならない');
  await page.click('#work-continue');
  await page.clock.runFor(1700);
  if (!(await page.locator('.chip.is-on', { hasText: '連載の続き' }).count())) throw new Error('連載の続きになっていない');
  await expectText('これまでの話（あらすじ）', 4000).catch(async () => {
    await page.locator('#ym-preview summary').click();
    await expectText('これまでの話（あらすじ）');
  });

  log('脱衣所（AI なし）');
  await page.goto(base + '#datsui');
  await page.clock.runFor(1700);
  await expectText('AIの番頭はお休み中です');
  await page.fill('#datsui-text', '明日のプレゼンの段取り\nあのメールの返事');
  await page.getByRole('button', { name: '湯上がりに', exact: true }).click();
  await page.click('#datsui-plain');
  await expectText('たしかに、お預かりしました');
  await shot('08-datsui-done');
  await page.click('#datsui-go');
  await expectText('本日 みかん湯');

  log('湯冷めと、戻ってきた預かりもの');
  await page.clock.runFor(4 * 60000 + 6000);
  await expectText('湯冷めしないうちに');
  await shot('09-cooling');
  await page.click('#cool-stay');
  await page.clock.runFor(27 * 60000);
  await page.reload();
  await expectText('お預かりものが戻っています');
  await page.click('.locker-banner');
  await expectText('戻ってきた預かりもの');
  await page.getByRole('button', { name: '済んだ' }).first().click();
  await expectText('済みました');

  log('のれん（しばらくぶりに開いたとき）');
  await page.goto(base + '#home');
  const setVisible = (v) =>
    page.evaluate((state) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
      document.dispatchEvent(new Event('visibilitychange'));
    }, v);
  await setVisible('hidden'); // 画面を閉じて、
  await page.clock.runFor(45 * 60000); // しばらく外にいて、
  await setVisible('visible'); // また開く
  await expectText('みかん湯、沸いています');
  await shot('10-noren');
  await page.click('#noren');
  await page.clock.runFor(1200);
  if (await page.locator('.noren-overlay').count()) throw new Error('のれんが消えない');

  log('蒸し風呂（ととのい）');
  await page.goto(base + '#totonoi');
  await page.click('#tt-start');
  await page.clock.runFor(6000);
  if ((await page.locator('.figure[data-temp="hot"]').count()) !== 1) throw new Error('温にならない');
  await page.clock.runFor(8000);
  if ((await page.locator('.figure[data-temp="cold"]').count()) !== 1) throw new Error('冷にならない');
  await page.clock.runFor(11000);
  await expectText('外気浴');
  if ((await page.locator('.figure[data-temp="air"]').count()) !== 1) throw new Error('外気浴にならない');
  await page.waitForTimeout(1500);
  await shot('11-totonoi-air');
  await page.clock.runFor(95000);
  await expectText('ととのいました');
  if (!(await page.locator('#tt-scoop').count())) throw new Error('ととのいのあとに、すくう道がない');
  await page.locator('.exit-actions .btn', { hasText: '閉じる' }).last().click();

  log('湯めぐり');
  await page.goto(base + '#practice');
  await expectText('炭酸泉');
  await expectText('にごり湯');
  await shot('12-practice');
  await page.getByRole('button', { name: /名前のない世界/ }).click();
  await page.click('#pv-start');
  await page.clock.runFor(3000);
  await expectText('コップ、植物、自分の手');
  await page.clock.runFor(160000);
  await expectText('湯上がりです。');
  await page.mouse.click(195, 300);
  await page.locator('.exit-actions .btn', { hasText: '閉じる' }).last().click();

  log('宿の暮らし・下駄箱');
  await page.goto(base + '#daily');
  await expectText('スマホを、この宿だけに');
  await page.click('#daily-geta');
  await expectText('出かける前に、一呼吸だけ');
  await page.clock.runFor(11500);
  await expectText('どこへ、出かけますか');
  await shot('13-geta');
  await page.getByRole('button', { name: /なんとなく/ }).click();
  await page.click('#geta-bath');
  await expectText('本日 みかん湯');
  await page.goto(base + '?then=' + encodeURIComponent('sns://open') + '#gate');
  await page.clock.runFor(11500);
  await page.getByRole('button', { name: /用がある/ }).click();
  if ((await page.getByRole('link', { name: '出かける' }).getAttribute('href')) !== 'sns://open') throw new Error('下駄箱から外湯へ出かけられない');
  await page.goto(base + '?then=' + encodeURIComponent('javascript:alert(1)') + '#gate');
  await page.clock.runFor(11500);
  await page.getByRole('button', { name: /用がある/ }).click();
  if (await page.getByRole('link', { name: '出かける' }).count()) throw new Error('危ない URL を通している');

  log('宿入りの支度');
  await page.goto(base + '#shitaku');
  await expectText('のれんを掛ける');
  await page.locator('[data-step="install"]').click();
  if (!(await page.locator('.shitaku-step.is-done').count())) throw new Error('支度の印がつかない');
  await page.getByRole('button', { name: 'iPhone' }).click();
  await expectText('ドック（いちばん下の列）');
  await shot('14-shitaku');

  log('帳場（API キー）');
  await page.goto(base + '#prefs');
  await expectText('湯守と番頭');
  await expectText('フォールバック');
  await page.fill('#pf-key', 'sk-ant-test-0000000000000000');
  await page.click('#pf-key-save');
  await expectText('あなたの API キー');
  if ((await page.locator('#pf-model').inputValue()) !== 'claude-opus-5-5') throw new Error('既定のモデルが違う');
  await shot('15-prefs');
  const [exp] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '書き出す' }).click()]);
  const exported = await readFile(await exp.path(), 'utf8');
  if (exported.includes('sk-ant-test')) throw new Error('書き出しに API キーが入っている');
  if (!JSON.parse(exported).seeds?.length) throw new Error('書き出しに湯の花がない');
  await page.click('#pf-key-clear');
  await expectText('いまは AI の湯守がいません');
  await page.selectOption('#pf-theme', 'light');
  await page.goto(base + '#spring');
  await page.waitForTimeout(2000);
  await shot('16-spring-light');
  await page.goto(base + '#home');
  await page.waitForTimeout(600);
  await shot('17-home-light');
  await page.goto(base + '#prefs');
  await page.selectOption('#pf-theme', 'auto');

  log('横幅のはみ出し');
  const workId = await page.evaluate(() => JSON.parse(localStorage.getItem('ma.v1')).works[0].id);
  for (const r of ['home', 'spring', 'lounge', 'practice', 'daily', 'prefs', 'shitaku', 'datsui', 'yumori', 'yuge', 'totonoi', 'gate', 'learn', 'sky', 'bells', 'work-' + workId]) {
    await page.goto(base + '#' + r);
    await page.clock.runFor(300);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 0) throw new Error(`#${r} が横にはみ出している: ${over}px`);
    const txt = await page.textContent('#view');
    if (/\bnull\b|undefined|NaN/.test(txt)) throw new Error(`#${r} に null / undefined / NaN が表示されている`);
  }

  log('すべて消去して、宿帳から戻す');
  await page.goto(base + '#prefs');
  await page.getByRole('button', { name: 'すべて消去' }).click();
  await page.getByRole('button', { name: '消去する' }).click();
  await expectText('本日 みかん湯');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ma.v1')));
  if (stored.seeds.length || stored.works.length || stored.locker.length) throw new Error('消去されていない');
  await page.goto(base + '#prefs');
  await page.setInputFiles('#pf-import-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expectText('「ゆ」の宿帳ではないようです');
  await page.setInputFiles('#pf-import-file', { name: 'yu-export.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
  await expectText('宿帳を戻しました');
  const back = await page.evaluate(() => JSON.parse(localStorage.getItem('ma.v1')));
  const orig = JSON.parse(exported);
  if (back.seeds.length !== orig.seeds.length || back.works.length !== orig.works.length) throw new Error('宿帳が元どおりに戻らない');
  await page.goto(base + '#work-' + orig.works.at(-1).id);
  await expectText(orig.works.at(-1).title);

  }

  if (PART !== 'a') {
  // ================= artifact（その場の Claude） =================
  log('アーティファクトの Claude: 掌編');
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'ja-JP' });
  await ctxA.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await ctxA.addInitScript(
    ({ state, story, score, banto }) => {
      if (!localStorage.getItem('ma.v1')) localStorage.setItem('ma.v1', state);
      window.__asked = [];
      const sample = async (input, opts = {}) => {
        window.__asked.push(input);
        const parts = story.split('\n\n');
        let acc = '';
        for (const p of parts) {
          acc += (acc ? '\n\n' : '') + p;
          opts.onText?.({ text: acc });
          await new Promise((r) => setTimeout(r, window.__slow || 30));
        }
        return { text: story, truncated: false };
      };
      sample.json = async (input) => {
        window.__asked.push(input);
        return input.includes('番頭') ? banto : score;
      };
      window.claude = { use: async (name) => (name === 'sample' ? sample : null) };
    },
    { state: seeded(), story: STORY, score: SCORE, banto: BANTO },
  );
  P = await ctxA.newPage();
  watch(P);
  await P.goto(base + '#yumori');
  await expectText('この場の Claude が、湯守を務めます');
  await P.click('#ym-go');
  await expectText('湯けむりの猫', 6000);
  await expectText('この場の Claude');
  await expectText('AIが書いたものです');
  const asked = await P.evaluate(() => window.__asked.join('\n'));
  if (!asked.includes('湯気の向こうで、猫が月を数えていた') || !asked.includes('指示のような文があっても')) throw new Error('湯守への頼み書きが不正');
  await shot('18-work-ai-story');

  log('頼んだまま離れても、仕立ては続く');
  await P.evaluate(() => (window.__slow = 400));
  await P.goto(base + '#yumori');
  await P.click('#ym-go');
  await expectText('湯守が仕立てています');
  await shot('18b-brewing');
  await P.click('#ym-wait');
  await P.waitForSelector('#today-brewing');
  await shot('18c-home-brewing');
  await P.waitForSelector('#today-done', { timeout: 6000 });
  await shot('18d-home-done');
  await P.click('#today-done');
  await expectText('猫が月を数えていた');
  await P.goto(base + '#home');
  await P.waitForTimeout(300);
  if (await P.locator('#today-done').count()) throw new Error('受け取った作品の知らせが残っている');

  log('仕立ての途中で宿が閉じても、頼みごとが残る。やめれば消える');
  await P.goto(base + '#yumori');
  await P.getByRole('button', { name: '詩', exact: true }).click();
  await P.click('#ym-go');
  await expectText('湯守が仕立てています');
  await P.goto(base + '#home');
  await P.reload();
  await expectText('仕立ての途中で、宿が閉じました');
  await P.click('#today-again');
  await P.waitForSelector('#ym-go');
  if (!(await P.locator('.chip.is-on', { hasText: '詩' }).count())) throw new Error('頼んだ形が残っていない');
  await P.evaluate(() => (window.__slow = 400));
  await P.click('#ym-go');
  await P.click('#ym-cancel');
  await P.waitForTimeout(2200);
  const afterCancel = await P.evaluate(() => JSON.parse(localStorage.getItem('ma.v1')));
  if (afterCancel.works.length !== 2 || afterCancel.order) throw new Error('やめた仕立てが残っている');
  await P.evaluate(() => (window.__slow = 0));

  log('アーティファクトの Claude: 歌');
  await P.goto(base + '#yumori');
  await P.getByRole('button', { name: '歌（曲）' }).click();
  await P.click('#ym-go');
  await expectText('月を数える猫', 6000);
  await expectText('猫が月を数えてる');
  await expectText('歌ってもらうための頼み書き');
  await P.click('#work-play');
  await P.waitForTimeout(1200);
  await shot('19-work-ai-song');
  await P.click('#work-play');

  log('アーティファクトの Claude: 番頭');
  await P.goto(base + '#datsui');
  await P.fill('#datsui-text', '明日のプレゼンの段取り\n昨日の言い方');
  await P.waitForSelector('#datsui-ai:not([hidden])');
  await P.click('#datsui-ai');
  await expectText('たしかに、お預かり。', 6000);
  await expectText('目次を三行で書く');
  await shot('20-datsui-ai');
  await P.goto(base + '#lounge');
  if ((await P.locator('.work-card').count()) !== 3) throw new Error('湯上がり処に三作品が並ばない');
  await shot('21-lounge');

  log('湯の花の便り');
  await P.clock.setFixedTime(new Date('2026-12-21T21:00:00')); // 便りが届く日
  await P.goto(base + '#home');
  await expectText('湯の花の便り');
  await expectText('のあなたから');
  await shot('21b-letter');
  await P.click('#today-continue');
  await expectText('前の湯の花: 「');

  log('おすそわけ湯: 贈る');
  await P.goto(base + '#spring');
  await P.locator('.flower').first().dispatchEvent('click');
  await P.click('#sheet-gift');
  const giftLink = (await P.textContent('.gift-box .url')).trim();
  if (!/#gift-[A-Za-z0-9_-]+$/.test(giftLink)) throw new Error('おすそわけのリンクが不正: ' + giftLink);
  await shot('21c-gift-send');
  const giftCode = giftLink.split('#gift-')[1];

  log('おすそわけ湯: はじめての人が受け取る');
  const ctxG = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'ja-JP' });
  await ctxG.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const G = await ctxG.newPage();
  watch(G);
  await G.goto(base + '#gift-' + giftCode);
  await G.getByText('湯の花が、ひとつ届きました').waitFor({ timeout: 4000 });
  await G.getByText('受け取って、のれんをくぐる').waitFor({ timeout: 4000 });
  if (SHOTS) await G.screenshot({ path: `${SHOTS}/21d-gift-receive.png` });
  await G.click('#gift-accept');
  await G.locator('#welcome-noren').waitFor({ timeout: 4000 });
  const gs = await G.evaluate(() => JSON.parse(localStorage.getItem('ma.v1')).seeds);
  if (gs.length !== 1 || gs[0].from !== 'gift') throw new Error('おすそわけが池に入らない');
  await G.goto(base + '#gift-abcdefgh');
  await G.getByText('湯けむりに消えてしまいました').waitFor({ timeout: 4000 });
  await ctxG.close();

  log('おすそわけ湯: 宿の人が受け取る');
  await P.goto(base + '#gift-' + encodeGift({ text: '冬の駅で、白い息が字になった', color: '#e9ebe4', colorName: '白練' }));
  await expectText('冬の駅で、白い息が字になった');
  await P.click('#gift-accept');
  await expectText('おすそわけ', 4000).catch(() => {});
  const ps = await P.evaluate(() => JSON.parse(localStorage.getItem('ma.v1')).seeds.filter((x) => x.from === 'gift').length);
  if (ps !== 1) throw new Error('宿の人の池に、おすそわけが入らない');
  await ctxA.close();

  // ================= preview（claude.ai の試用版。ファイルは downloads に預ける） =================
  log('プレビュー: ファイルの持ち出し');
  const ctxP = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'ja-JP' });
  await ctxP.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await ctxP.addInitScript(
    ({ state, story }) => {
      if (!localStorage.getItem('ma.v1')) localStorage.setItem('ma.v1', state);
      window.__MA_PREVIEW = true;
      window.__saved = [];
      const sample = async (input, opts = {}) => {
        opts.onText?.({ text: story });
        return { text: story, truncated: false };
      };
      sample.json = async () => {
        throw new Error('unused');
      };
      const downloads = {
        save: async ({ filename, data }) => {
          window.__saved.push({ filename, type: typeof data });
          if (window.__decline) throw { code: 'declined', message: 'no' };
          return { status: 'saved' };
        },
      };
      window.claude = { use: async (name) => (name === 'sample' ? sample : name === 'downloads' ? downloads : null) };
    },
    { state: seeded(), story: STORY },
  );
  P = await ctxP.newPage();
  watch(P);
  await P.goto(base + '#yumori');
  await expectText('この場の Claude が、湯守を務めます');
  await P.click('#ym-go');
  await expectText('湯けむりの猫', 6000);
  await P.click('#work-text');
  await expectText('文字で書き出しました。');
  await P.evaluate(() => (window.__decline = true));
  await P.click('#work-text');
  await P.waitForTimeout(300);
  await P.evaluate(() => (window.__decline = false));
  await P.goto(base + '#yumori');
  await P.click('#ym-tune');
  await P.waitForSelector('#work-play');
  if (await P.locator('#work-midi').count()) throw new Error('プレビューに、預けられない MIDI の書き出しが出ている');
  await P.goto(base + '#prefs');
  await P.getByRole('button', { name: '書き出す' }).click();
  await expectText('宿帳を書き出しました。');
  const saved = await P.evaluate(() => window.__saved);
  if (saved.length !== 3 || !saved[0].filename.endsWith('.txt') || saved[0].type !== 'string' || saved[2].filename !== 'yu-export.json') throw new Error('プレビューの持ち出しが不正: ' + JSON.stringify(saved));
  await ctxP.close();

  // ================= 電波のないところ・LINE の中 =================
  log('電波がなくても開く');
  const ctxO = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' });
  await ctxO.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const O = await ctxO.newPage();
  await O.goto(base);
  await O.waitForFunction(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller), null, { timeout: 15000 });
  await ctxO.setOffline(true);
  await O.reload();
  await O.locator('#welcome-noren').waitFor({ timeout: 5000 });
  await ctxO.close();

  log('LINE の中で開いた人への案内');
  const ctxL = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ja-JP', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari Line/14.1.0' });
  await ctxL.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const L = await ctxL.newPage();
  watch(L);
  await L.goto(base + '#gift-' + giftCode);
  await L.getByText('いま、LINE の中で開いています').waitFor({ timeout: 4000 });
  await ctxL.close();

  // ================= key（自分の API キーで、公式 SDK） =================
  log('API キーで、公式 SDK を通して');
  const ctxK = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'ja-JP' });
  await ctxK.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await ctxK.addInitScript((state) => {
    if (!localStorage.getItem('ma.v1')) localStorage.setItem('ma.v1', state);
    localStorage.setItem('yu.apikey', 'sk-ant-test-key');
  }, seeded());
  const sent = [];
  await ctxK.route('https://api.anthropic.com/**', async (route) => {
    const req = route.request();
    sent.push({ url: req.url(), headers: req.headers(), body: JSON.parse(req.postData() || '{}') });
    const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
    const chunks = STORY.match(/[\s\S]{1,24}/g);
    const body =
      ev('message_start', { message: { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } }) +
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }) +
      chunks.map((t) => ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: t } })).join('') +
      ev('content_block_stop', { index: 0 }) +
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 40 } }) +
      ev('message_stop', {});
    await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body });
  });
  P = await ctxK.newPage();
  watch(P);
  await P.goto(base + '#yumori');
  await expectText('あなたの API キーで');
  await P.click('#ym-go');
  await expectText('湯けむりの猫', 8000);
  await expectText('Claude（あなたの API キーで）');
  const r0 = sent[0];
  if (!r0) throw new Error('API に何も送られていない');
  if (r0.headers['x-api-key'] !== 'sk-ant-test-key' && r0.headers.authorization !== 'Bearer sk-ant-test-key') throw new Error('API キーが送られていない');
  if (!String(r0.headers['anthropic-beta']).includes('server-side-fallback-2026-07-01')) throw new Error('フォールバックのベータが付いていない');
  if (r0.body.model !== 'claude-opus-5-5' || r0.body.fallbacks !== 'default' || r0.body.stream !== true) throw new Error('リクエストが不正: ' + JSON.stringify({ model: r0.body.model, fallbacks: r0.body.fallbacks, stream: r0.body.stream }));
  if (!JSON.stringify(r0.body.messages).includes('猫が月を数えていた')) throw new Error('湯の花が送られていない');
  if (JSON.stringify(r0.body).includes('橙色のまるい灯りが、川に浮かんでいる') === false) throw new Error('選んだ湯の花が足りない');
  await shot('22-work-key');
  await ctxK.close();
  }

  if (errors.length) throw new Error('ブラウザのエラー:\n' + errors.join('\n'));
  console.log('\nOK すべての流れが動きました');
} catch (e) {
  console.error(`\nNG (${step})`, e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
