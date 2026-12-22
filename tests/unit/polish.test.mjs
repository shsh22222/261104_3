// 第6回専門家会議で加えたもの: 景色、宿帳を戻す、歌詞の取り出し、中のブラウザの見分け
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneryFor, moonPhase, parseHex, mixHex } from '../../app/js/lib/scenery.js';
import { bathFor } from '../../app/js/lib/baths.js';
import { readBackup, mergeById } from '../../app/js/lib/backup.js';
import { parseLyrics } from '../../app/js/lib/prompts.js';
import { inAppBrowser } from '../../app/js/lib/links.js';
import { seedTune } from '../../app/js/lib/compose.js';

const lum = (hex) => {
  const [r, g, b] = parseHex(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('景色: どの月・どの時刻でも、空と湯の上の文字が読める（対比 4.5 以上）', () => {
  for (const [dark, fg] of [
    [true, '#dbe4e7'],
    [false, '#15212a'],
  ])
    for (let m = 0; m < 12; m++)
      for (const h of [5, 8, 13, 17, 22]) {
        const d = new Date(2026, m, 15, h);
        const s = sceneryFor(d, bathFor(d), dark);
        for (const c of [s.sky[0], mixHex(s.sky[0], s.sky[1], 0.5), ...s.water]) assert.ok(contrast(fg, c) >= 4.5, `${m + 1}月${h}時 ${dark ? '夜' : '昼'}の画面 ${c}: ${contrast(fg, c).toFixed(2)}`);
      }
});

test('景色: 月の満ち欠けが、実際の新月・満月に近い', () => {
  const near = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b)) < 0.03;
  assert.ok(near(moonPhase(new Date(Date.UTC(2024, 8, 18, 2, 34))), 0.5)); // 2024-09-18 満月
  assert.ok(near(moonPhase(new Date(Date.UTC(2024, 3, 8, 18, 21))), 0)); // 2024-04-08 新月（日食の日）
});

test('景色: 季節のものが、その季節にだけ舞う', () => {
  const at = (m, h = 22) => {
    const d = new Date(2026, m - 1, 10, h);
    return sceneryFor(d, bathFor(d), true);
  };
  assert.equal(at(1).fall, 'snow');
  assert.equal(at(4).fall, 'petal');
  assert.equal(at(6).fall, 'firefly');
  assert.equal(at(6, 13).fall, null);
  assert.equal(at(12).float.kind, 'fruit');
  assert.equal(at(8, 13).moon, null);
});

const seed = { id: 'abc1', t: 1700000000000, text: '湯気の向こうの猫', color: '#9b8ac4', colorName: '藤', tex: ['ふわふわ'] };

test('宿帳を戻す: 書き出したものが、そのまま帰ってくる', () => {
  const tune = seedTune(seed);
  const b = readBackup(
    JSON.stringify({
      v: 1,
      seeds: [seed],
      works: [
        { id: 'w1', t: 1700000001000, kind: 'tune', title: '猫', score: tune, seeds: ['abc1'], source: [seed], via: 'local' },
        { id: 'w2', t: 1700000002000, kind: 'story', title: '第二話', body: '本文', serialId: 'w0', serialTitle: '猫の話', chapter: 2 },
      ],
      locker: [{ id: 'l1', t: 1, due: 2, no: 7, text: '会議', kind: 'later' }],
    }),
  );
  assert.equal(b.seeds[0].text, seed.text);
  assert.deepEqual(b.works[0].score.melody, tune.melody);
  assert.equal(b.works[1].chapter, 2);
  assert.equal(b.locker[0].no, 7);
});

test('宿帳を戻す: 知らない形は断り、危ない値は通さない', () => {
  for (const bad of ['', 'null', '[]', '{"v":1}', '{"v":2,"seeds":[],"works":[]}', 'x'.repeat(50)]) assert.equal(readBackup(bad), null);
  const b = readBackup(
    JSON.stringify({
      v: 1,
      seeds: [{ ...seed, color: 'red;background:url(//x)' }, { ...seed, id: '"><img>' }, { ...seed, id: 'n1', text: '   ' }, null, 5],
      works: [{ id: 'w9', t: 5, kind: 'evil', title: 'x' }, { id: 'w8', t: 5, kind: 'song', title: '音符なし', score: {} }],
      settings: { aiModel: 'other' },
    }),
  );
  assert.equal(b.seeds.length, 1);
  assert.equal(b.seeds[0].color, '#7aa6a1');
  assert.equal(b.works.length, 0);
  assert.equal(b.settings, undefined);
});

test('宿帳を戻す: いまあるものは消さず、重ならない', () => {
  const a = [{ id: 'a', t: 2, text: 'いま' }];
  const m = mergeById(a, [{ id: 'a', t: 2, text: '昔' }, { id: 'b', t: 1 }, { id: 'b', t: 1 }]);
  assert.deepEqual(m.map((x) => x.id), ['b', 'a']);
  assert.equal(m[1].text, 'いま');
});

test('歌の貼り付け: 歌詞だけを取り出す', () => {
  const body = '## 歌詞\n\n湯気の向こうで\n猫が月を数えてる\n\n## コード進行\nC - Am - F - G\n\n## 曲調\n琴のバラード';
  assert.deepEqual(parseLyrics(body), ['湯気の向こうで', '猫が月を数えてる']);
  assert.deepEqual(parseLyrics('**歌詞**\n[1番]\n雨の音\n**曲調の説明**\n静かに'), ['[1番]', '雨の音']);
  assert.deepEqual(parseLyrics('雨の音\n傘の色'), ['雨の音', '傘の色']);
});

test('ほかのアプリの中のブラウザを見分ける', () => {
  assert.equal(inAppBrowser('Mozilla/5.0 (iPhone) AppleWebKit Safari Line/14.1.0'), 'LINE');
  assert.equal(inAppBrowser('Mozilla/5.0 Instagram 300.0'), 'Instagram');
  assert.equal(inAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1'), null);
  assert.equal(inAppBrowser('Mozilla/5.0 (Linux; Android 15) Chrome/131 Mobile Safari/537.36 Online/1'), null);
});
