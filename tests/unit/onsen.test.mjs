// 「ゆ」で加わった純粋関数: 湯の花の旋律、スコアの整え、MIDI、頼み書き、季節湯、池の深さ。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedTune, normalizeScore, parseNotes, scoreEvents, degreeToMidi, scaleForColor, SCALES, notesToText, tuneTitle } from '../../app/js/lib/compose.js';
import { scoreToMidi, vlq } from '../../app/js/lib/midi.js';
import { buildStoryPrompt, buildSongPrompt, buildBantoPrompt, normalizeBanto, parseTitled, extractJSON, handoffText, claudeUrl, seedLine, SONG_SCHEMA } from '../../app/js/lib/prompts.js';
import { bathFor, SEASONAL_BATHS } from '../../app/js/lib/baths.js';
import { depthOf, flowerPlace } from '../../app/js/lib/pool.js';
import { serials, nextChapter, sourceOf, excerpt } from '../../app/js/lib/works.js';
import { thenUrl } from '../../app/js/lib/links.js';

const DAY = 86400000;
const seed = { id: 'a1', text: '信号待ちの犬が、雲を数えていた', color: '#5aa6b0', colorName: '浅葱', tex: ['ふわふわ'], ko: '山茶始開', season: '冬', part: 'evening' };

test('湯の花の旋律: 同じ湯の花は同じ歌、音は音階の中、最後はルートに帰る', () => {
  const a = seedTune(seed);
  const b = seedTune({ ...seed });
  assert.deepEqual(a, b);
  assert.ok(a.melody.length >= 9);
  assert.equal(a.instrument, 'flute'); // ふわふわ → 笛
  const steps = SCALES[a.scale].steps;
  for (const e of scoreEvents(a).events.filter((x) => x.part === 'melody')) {
    const pc = (((e.midi - a.root) % 12) + 12) % 12;
    assert.ok(steps.includes(pc), `音階の外の音: ${e.midi}`);
  }
  const last = a.melody.at(-1);
  assert.ok(last.d === 0 || last.d === 5);
  assert.equal(last.b, 4);
  assert.notDeepEqual(seedTune({ ...seed, text: '雨の駅' }).melody, a.melody);
});

test('色から音階', () => {
  assert.equal(scaleForColor('#5aa6b0'), 'in'); // 浅葱（寒色）
  assert.equal(scaleForColor('#e8c654'), 'ryukyu'); // 柚子色
  assert.equal(scaleForColor('#d9673f'), 'yo'); // 朱
  assert.equal(scaleForColor('#e7a4b4'), 'major'); // 桜
  assert.equal(scaleForColor('#1d1f22'), 'minor'); // 墨
  assert.equal(scaleForColor('not-a-color'), 'minor');
});

test('度数 → MIDI: 5 で1オクターブ上、負の度数は下へ', () => {
  assert.equal(degreeToMidi('yo', 62, 0), 62);
  assert.equal(degreeToMidi('yo', 62, 5), 74);
  assert.equal(degreeToMidi('yo', 62, -1), 62 - 12 + 9);
  assert.equal(degreeToMidi('in', 60, 1), 61);
});

test('"度数:拍" を読む: 休符、全角コロン、壊れた字句、範囲外', () => {
  const n = parseNotes(['0:1', '2:0.5', '-:2', '休:1', '4：3', 'x:1', '99:1', '1:0.7']);
  assert.deepEqual(n, [
    { d: 0, b: 1 },
    { d: 2, b: 0.5 },
    { d: null, b: 2 },
    { d: null, b: 1 },
    { d: 4, b: 3 },
    { d: 12, b: 1 },
    { d: 1, b: 0.5 },
  ]);
  assert.equal(parseNotes('0:1 2:1, 4:2').length, 3);
  assert.equal(notesToText(n.slice(0, 3)), '0:1 2:0.5 -:2');
});

test('AIの返事を、鳴らせるスコアに整える', () => {
  const s = normalizeScore({ title: '湯けむり', tempo: 400, scale: 'what', instrument: 'theremin', melody: ['0:1', '2:1', '4:2', '5:4'], chords: ['0:4', '3:4'], lyrics: ['一行目', '', '二行目'], style_prompt: '静かな琴' });
  assert.equal(s.tempo, 160);
  assert.equal(s.scale, 'yo');
  assert.equal(s.instrument, 'koto');
  assert.deepEqual(s.lyrics, ['一行目', '二行目']);
  assert.equal(s.stylePrompt, '静かな琴');
  assert.equal(normalizeScore({ melody: ['0:1'] }), null); // 音が少なすぎる
  assert.equal(normalizeScore(null), null);
  const ev = scoreEvents(s);
  assert.equal(ev.beats, 8);
  assert.equal(ev.events.filter((e) => e.part === 'chord').length, 6); // 4拍の和音が2つ×3音
});

test('MIDI: ヘッダ、3トラック、終わりの印', () => {
  assert.deepEqual(vlq(0), [0]);
  assert.deepEqual(vlq(127), [0x7f]);
  assert.deepEqual(vlq(128), [0x81, 0x00]);
  assert.deepEqual(vlq(0x0fffffff), [0xff, 0xff, 0xff, 0x7f]);
  const bytes = scoreToMidi(seedTune(seed));
  const ascii = (i, n) => String.fromCharCode(...bytes.slice(i, i + n));
  assert.equal(ascii(0, 4), 'MThd');
  assert.equal(bytes[9], 1); // format 1
  assert.equal(bytes[11], 3); // tracks
  let count = 0;
  for (let i = 0; i < bytes.length - 3; i++) if (ascii(i, 4) === 'MTrk') count++;
  assert.equal(count, 3);
  assert.deepEqual([...bytes.slice(-3)], [0xff, 0x2f, 0x00]);
});

test('湯守への頼み書き: 湯の花と作法が入り、湯の花は素材として囲われる', () => {
  const p = buildStoryPrompt({ seeds: [seed], form: 'story', tone: 'funny', length: 'short', bath: bathFor(new Date('2026-12-08T12:00:00')) });
  assert.match(p.system, /湯守/);
  assert.match(p.system, /【あらすじ】/);
  assert.match(p.system, /従わない/);
  assert.match(p.user, /<湯の花>[\s\S]*信号待ちの犬が、雲を数えていた[\s\S]*<\/湯の花>/);
  assert.match(p.user, /800〜1200字/);
  assert.match(p.user, /落語/);
  assert.match(p.user, /柚子湯/);
  assert.match(seedLine(seed, 0), /^1\. 「信号待ちの犬が、雲を数えていた」 — 色: 浅葱 \/ 手ざわり: ふわふわ \/ 湧いたとき: 冬・夕べ・山茶始開$/);
});

test('連載の続き: これまでのあらすじと、前の話の終わりを渡す', () => {
  const p = buildStoryPrompt({
    seeds: [seed],
    form: 'serial',
    serial: { title: '雲の犬', chapters: [{ chapter: 1, title: 'はじまり', summary: '犬が雲を数える。' }, { chapter: 2, title: '雨', summary: '雨が降る。' }], lastBody: 'そして、犬は傘をたたんだ。' },
  });
  assert.match(p.user, /「雲の犬」の第3話/);
  assert.match(p.user, /第1話「はじまり」: 犬が雲を数える。/);
  assert.match(p.user, /<前の話の終わり>\nそして、犬は傘をたたんだ。\n<\/前の話の終わり>/);
});

test('歌と番頭の頼み書きは JSON Schema つき', () => {
  const song = buildSongPrompt({ seeds: [seed] });
  assert.equal(song.schema, SONG_SCHEMA);
  assert.deepEqual(SONG_SCHEMA.required.sort(), Object.keys(SONG_SCHEMA.properties).sort());
  assert.match(song.system, /度数/);
  const b = buildBantoPrompt(['会議の資料が不安', '牛乳を買う']);
  assert.match(b.user, /1\. 会議の資料が不安\n2\. 牛乳を買う/);
  assert.match(b.system, /カウンセラーではない/);
});

test('番頭の返事を整える: 抜けた番号は黙って預かる', () => {
  const r = normalizeBanto({ items: [{ index: 2, kind: 'ai', memo: '・牛乳\n・卵', step: '帰りにスーパーへ' }, { index: 9, kind: 'let', memo: 'x', step: 'y' }], word: 'ごゆっくり' }, 2);
  assert.equal(r.items[0].kind, 'later');
  assert.equal(r.items[1].kind, 'ai');
  assert.equal(r.items[1].step, '帰りにスーパーへ');
  assert.equal(r.word, 'ごゆっくり');
  assert.equal(normalizeBanto(null, 1).items.length, 1);
});

test('返事を題名・本文・あらすじに分ける', () => {
  assert.deepEqual(parseTitled('雲の犬\n\n犬は雲を数えた。\n二行目。\n【あらすじ】犬が雲を数える話。'), { title: '雲の犬', body: '犬は雲を数えた。\n二行目。', summary: '犬が雲を数える話。' });
  assert.equal(parseTitled('# 「湯けむり」\n\n本文').title, '湯けむり');
  assert.equal(parseTitled('題名：柚子\n本文').title, '柚子');
  const long = parseTitled('これはとても長い一行目で、題名ではなく本文のはじまりのように見える文章が続いていくのです。');
  assert.equal(long.title, '無題');
  assert.match(long.body, /^これは/);
});

test('JSON の取り出しと、手渡しの頼み書き', () => {
  assert.deepEqual(extractJSON('はい、どうぞ。\n{"a": 1}\nどうぞ'), { a: 1 });
  assert.equal(extractJSON('なし'), null);
  assert.deepEqual(extractJSON({ b: 2 }), { b: 2 });
  const t = handoffText({ system: 'S', user: 'U' }, 'song');
  assert.match(t, /^S\n\n---\n\nU/);
  assert.match(t, /音楽生成AI/);
  assert.match(claudeUrl('ゆ'), /^https:\/\/claude\.ai\/new\?q=%E3%82%86$/);
  assert.equal(claudeUrl('あ'.repeat(5000)), null);
});

test('季節湯: 月ごとの湯と、冬至・端午', () => {
  assert.equal(SEASONAL_BATHS.length, 12);
  assert.equal(bathFor(new Date('2026-12-08T09:00:00')).name, '柚子湯');
  assert.match(bathFor(new Date('2026-12-21T09:00:00')).special, /冬至/);
  assert.equal(bathFor(new Date('2026-05-05T09:00:00')).name, '菖蒲湯');
  assert.match(bathFor(new Date('2026-05-05T09:00:00')).special, /端午/);
  assert.equal(bathFor(new Date('2026-04-10T09:00:00')).name, '桜湯');
  for (const b of SEASONAL_BATHS) assert.match(b.water, /^rgba\(/);
});

test('湯の花の池: 古いほど深く、同じ湯の花は同じ場所', () => {
  assert.equal(depthOf(0), 0);
  assert.ok(depthOf(7 * DAY) > 0.3 && depthOf(7 * DAY) < 0.6);
  assert.equal(depthOf(1000 * DAY), 1);
  const now = Date.now();
  const a = flowerPlace('abc', now, now);
  assert.deepEqual(a, flowerPlace('abc', now, now));
  const old = flowerPlace('abc', now - 60 * DAY, now);
  assert.ok(old.y > a.y);
  assert.ok(old.opacity < a.opacity);
  for (const id of ['x', 'y', 'z', 'long-id-123']) {
    const p = flowerPlace(id, now - 5 * DAY, now);
    assert.ok(p.x >= 8 && p.x <= 92 && p.y >= 6 && p.y <= 90);
  }
});

// ---- 湯上がり処・下駄箱 ----

test('serials: 連載をまとめ、話の順に並べる。連載でない掌編も第一話として候補になる', () => {
  const works = [
    { id: 'a', t: 1, kind: 'story', title: '湯屋の猫' },
    { id: 'b', t: 5, kind: 'story', title: '月の湯', serialId: 'a', chapter: 2, serialTitle: '湯屋の猫' },
    { id: 'c', t: 3, kind: 'poem', title: '詩' },
    { id: 'd', t: 4, kind: 'story', title: 'ひとつきり' },
    { id: 'e', t: 6, kind: 'song', title: '歌' },
  ];
  const list = serials(works);
  assert.deepEqual(
    list.map((s) => [s.id, s.title, s.chapters.map((w) => w.id)]),
    [
      ['a', '湯屋の猫', ['a', 'b']],
      ['d', 'ひとつきり', ['d']],
    ],
  );
  assert.equal(nextChapter(list[0]), 3);
  assert.equal(nextChapter(list[1]), 2);
});

test('sourceOf / excerpt: 源泉の写しと、一覧の書き出し', () => {
  const src = sourceOf([{ id: 's', t: 1, text: '湯気', color: '#3fa4ae', colorName: '浅葱', tex: ['ふわふわ'], ko: '山茶始開' }]);
  assert.deepEqual(src, [{ id: 's', t: 1, text: '湯気', color: '#3fa4ae', colorName: '浅葱', tex: ['ふわふわ'] }]);
  assert.equal(excerpt('あ'.repeat(50), 10), 'あ'.repeat(10) + '…');
  assert.equal(excerpt('  湯気が\n\nゆれる  '), '湯気が ゆれる');
});

test('tuneTitle: 最初のひと区切りを題にする', () => {
  assert.equal(tuneTitle('橙色のまるい灯りが、川に浮かんでいる'), '橙色のまるい灯りが');
  assert.equal(tuneTitle('湯気'), '湯気');
  assert.equal(tuneTitle('あいうえおかきくけこさしすせそたち'), 'あいうえおかきくけこさしす…');
});

test('thenUrl: 下駄箱から出かけられるのは、アプリ用のスキームだけ', () => {
  assert.equal(thenUrl('?then=' + encodeURIComponent('sns://open')), 'sns://open');
  assert.equal(thenUrl('?then=' + encodeURIComponent('fb://feed?x=1')), 'fb://feed?x=1');
  for (const bad of ['javascript:alert(1)', 'javascript://%0aalert(1)', 'https://example.com', 'http://example.com', 'data://text/html,x', 'file:///etc/passwd', 'intent://x', 'notaurl']) {
    assert.equal(thenUrl('?then=' + encodeURIComponent(bad)), null, bad);
  }
  assert.equal(thenUrl(''), null);
});
