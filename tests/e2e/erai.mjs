// えらいこっちゃを実ブラウザで一周する。 node tests/e2e/erai.mjs [スクリーンショットの保存先]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { start } from '../../scripts/serve.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  const { execSync } = await import('node:child_process');
  ({ chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`));
}
const shots = process.argv[2];
const server = await start(0, fileURLToPath(new URL('../../erai', import.meta.url)));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const errors = [];

async function open(opt = {}, init) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...opt });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => errors.push(e.message));
  if (init) await p.addInitScript(init);
  await p.goto(url);
  return p;
}
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('eraikoccha-v1') || '{}'));
const enter = async (p) => {
  await p.tap('#gateOff');
  await p.waitForSelector('#home:not([hidden])');
};
// 着地の瞬間に必ず押す名人
const master = (p) =>
  p.evaluate(async () => {
    const { Toss } = await import('/js/scenes.js');
    const step = Toss.prototype.step;
    Toss.prototype.step = function (dt) {
      step.call(this, dt);
      if (this.phase === 'ready' && this.t > 0.4) this.tap(100, 100);
      else if (this.phase === 'air' && this.n < 4 && this.left() < 0.03) this.tap(100, 100);
    };
  });
const snap = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png` });

const cases = {
  async '名人が一周して、画面の外まで飛び、号外を保存し、捨てる'() {
    const p = await open();
    await enter(p);
    await master(p);
    await p.fill('#name', 'みかん');
    await p.fill('#deed', '水を飲んだ。');
    await p.tap('#go');
    await p.waitForSelector('#news:not([hidden])');
    assert.equal(await p.textContent('#newsText'), 'みかんさん「水を飲んだ」');
    for (let i = 0; i < 4; i++) {
      await p.tap('#newsPad');
      await p.waitForTimeout(120);
    }
    await p.waitForSelector('#toss:not([hidden])');
    for (let i = 0; i < 6; i++) {
      await p.waitForTimeout(1900);
      if (await p.isVisible('#toss')) await snap(p, `toss-${i}`);
    }
    await p.waitForSelector('#paper:not([hidden])', { timeout: 30000 });
    const d = await saved(p);
    assert.equal(d.members.length, 1);
    assert.equal(d.members[0].altitude, '測定不能');
    assert.equal(d.members[0].perfect, 4);
    assert.match(await p.textContent('#joined'), /1人目/);
    assert.match(await p.textContent('#paperText'), /画面の外/);
    await snap(p, 'paper');
    const [file] = await Promise.all([p.waitForEvent('download'), p.tap('#saveBtn')]);
    const png = await readFile(await file.path());
    assert.equal(png.readUInt32BE(16), 1080);
    assert.equal(png.readUInt32BE(20), 1500);
    await p.tap('#again');
    await p.tap('#bookBtn');
    assert.equal(await p.locator('#bookList li').count(), 1);
    await p.tap('#bookList button');
    await p.waitForSelector('#dropBtn:not([hidden])');
    await p.tap('#dropBtn');
    assert.equal((await saved(p)).members.length, 1, '一度押しただけでは捨てない');
    await p.tap('#dropBtn');
    assert.equal((await saved(p)).members.length, 0);
  },
  async 'なにも押さなくても、胴上げは最後まで進む'() {
    const p = await open();
    await enter(p);
    await p.tap('#lazy');
    for (let i = 0; i < 2; i++) {
      await p.tap('#newsPad');
      await p.waitForTimeout(120);
    }
    await p.waitForSelector('#paper:not([hidden])', { timeout: 50000 });
    const [m] = (await saved(p)).members;
    assert.equal(m.topic, 'nothing');
    assert.ok(m.p >= 11.9);
  },
  async '祭りにしてはいけない言葉では、太鼓を止める'() {
    const p = await open();
    await enter(p);
    for (const [deed, help] of [['もう死にたい', true], ['犬が死んだ', false], ['人を殴った', false]]) {
      await p.fill('#deed', deed);
      await p.tap('#go');
      await p.waitForSelector('#quiet:not([hidden])');
      assert.equal(await p.isVisible('#quietHelp'), help, deed);
      await p.tap('#quietBack');
      await p.waitForSelector('#home:not([hidden])');
    }
    assert.equal((await saved(p)).members.length, 0);
  },
  async '空のまま押しても始まらない。飛ばしても号外は出る。入力はただの文字として扱う'() {
    const p = await open();
    await enter(p);
    await p.tap('#go');
    assert.ok(await p.isVisible('#home'));
    await p.fill('#name', '<b>x</b>');
    await p.fill('#deed', '<img src=x onerror=a()>');
    await p.tap('#go');
    await p.tap('#news .skip');
    await p.waitForSelector('#paper:not([hidden])');
    assert.equal(await p.locator('#paperText img, #paperText b').count(), 0);
  },
  async 'Claude記者が書いた記事で刷る。だめなら編集部の原稿で刷る'() {
    const p = await open({}, () => {
      window.asked = [];
      const sample = async () => ({ text: '全部、快挙にします！' });
      sample.json = async (q) => {
        window.asked.push(q);
        if (window.asked.length > 1) throw { code: 'rate_limited' };
        return { head: '布団、涙の会見', sub: '国民が二度見', body: '布団は会見で「最後まで温かく送り出したかった」と語り、報道陣は全員、自分の布団に電話をかけた。', reacts: [{ title: 'まくら', line: 'ずっと味方です' }, { title: '床', line: '来ると信じていた' }], ad: { label: '求人', text: '朝の見張り役を募集。鶏の経験者は優遇します。' }, note: 'えらい日は、毎日ある。' };
      };
      window.claude = { use: async (n) => (n === 'sample' ? sample : null) };
    });
    await enter(p);
    await p.waitForSelector('#aiRow:not([hidden])');
    await p.tap('#aiBtn');
    await p.waitForFunction(() => document.getElementById('aiBtn').getAttribute('aria-pressed') === 'true');
    assert.match(await p.textContent('#aiSay'), /Claudeに送られます/);
    for (const [i, re] of [[0, /布団、涙の会見/], [1, /./]]) {
      await p.fill('#deed', '起きた');
      await p.tap('#go');
      await p.tap('#news .skip');
      await p.waitForSelector('#paper:not([hidden])');
      assert.match(await p.textContent('#paperText'), re);
      assert.equal(await p.isVisible('#saveBtn'), false, '保存できない場所では、保存ボタンを出さない');
      if (i === 0) await p.tap('#again');
    }
    assert.match(await p.evaluate(() => window.asked[0]), /<deed>起きた<\/deed>/);
    assert.equal((await saved(p)).members[1].art.by, undefined);
  },
  async '電波がなくても開ける。よそのアプリの棚は消さない'() {
    const p = await open();
    await p.evaluate(() => caches.open('yu-v4'));
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(() => navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await enter(p);
    assert.ok((await p.evaluate(() => caches.keys())).includes('yu-v4'));
  },
  async 'どの大きさでも横にはみ出さず、主なボタンに手が届く'() {
    for (const [width, height] of [[320, 568], [360, 640], [430, 932], [740, 900], [844, 390], [1280, 800]]) {
      const p = await open({ viewport: { width, height }, isMobile: width < 1000 });
      await enter(p);
      const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, inner: document.getElementById('home').scrollWidth - innerWidth }));
      assert.ok(r.over <= 0 && r.inner <= 0, `${width}: ${JSON.stringify(r)}`);
      await p.locator('#lazy').scrollIntoViewIfNeeded();
      await p.tap('#lazy', { trial: true });
      await p.context().close();
    }
  },
  async '動きを減らす設定でも、一周できる'() {
    const p = await open({ reducedMotion: 'reduce' });
    await enter(p);
    await p.fill('#deed', '笑った');
    await p.tap('#go');
    for (let i = 0; i < 4; i++) {
      await p.tap('#newsPad');
      await p.waitForTimeout(120);
    }
    await p.waitForSelector('#toss:not([hidden])');
    await p.waitForTimeout(6000);
    await snap(p, 'calm');
    await p.waitForSelector('#paper:not([hidden])', { timeout: 40000 });
  },
};

const results = await Promise.all(
  Object.entries(cases).map(async ([name, run]) => {
    try {
      await run();
      console.log(`ok   ${name}`);
      return true;
    } catch (e) {
      console.log(`NG   ${name}\n     ${String(e.stack || e).split('\n').slice(0, 6).join('\n     ')}`);
      return false;
    }
  }),
);
await browser.close();
server.close();
if (errors.length) console.log('ページのエラー:', errors);
process.exit(results.every(Boolean) && !errors.length ? 0 : 1);
