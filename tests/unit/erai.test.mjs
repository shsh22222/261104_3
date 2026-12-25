// えらいこっちゃ（erai/）の純粋関数と、オフライン用の一覧
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { CAST, CHIPS, TOPICS, compose, greeting, honor, tidyDeed, topicOf, tossReport, troupeName } from '../../erai/js/news.js';
import { judge } from '../../erai/js/safety.js';
import { LANDMARKS, TOP, altitudeOf, bigNumber, formatAltitude, landmarkAt, metersAt } from '../../erai/js/altitude.js';
import { forVertical, wrap } from '../../erai/js/tategaki.js';
import { PROP_IDS } from '../../erai/js/draw.js';
import { merge, prompt } from '../../erai/js/ai.js';

const ROOT = new URL('../../erai/', import.meta.url);

test('命にかかわる言葉は、祭りにしない', () => {
  for (const t of ['死にたい', 'もう消えたい', '生きるのがつらい', 'リスカした', '生きていたくない', '首を吊りたい']) assert.equal(judge(t), 'sos', t);
});

test('喪失や被害は、静かに受ける', () => {
  for (const t of ['祖母が亡くなった', '犬が死んだ', 'お葬式に行った', 'いじめられた', '殴られた', 'がんと診断された']) assert.equal(judge(t), 'grief', t);
});

test('だれかを傷つけたことは、祝わない', () => {
  for (const t of ['友だちを殴った', '万引きした', '飲酒運転した', '後輩をいじめた']) assert.equal(judge(t), 'harm', t);
});

test('ふつうの言葉や、たとえは止めない', () => {
  const ok = ['死ぬほど笑った', '死んだように寝た', 'がんばった', 'ボールを蹴った', '蚊を殺した', '疲れて死んだ', '布団から飛び降りた', '殺到する客をさばいた', '刺し身を食べた', '消しゴムを使った', 'もう消えた虹を見た', '技を盗んだ', 'ゲームで殺された', ...CHIPS];
  for (const t of ok) assert.equal(judge(t), 'ok', t);
});

test('題材の見分け', () => {
  const cases = {
    水を飲んだ: 'drink', 起きた: 'wake', 寝坊した: 'oversleep', 二度寝した: 'oversleep', 早く寝た: 'sleep', 息をした: 'breath',
    歯をみがいた: 'teeth', 歯医者を予約した: 'call', コーヒーをこぼした: 'fail', 忘れ物した: 'forget', 怒られた: 'fail', カレーを作った: 'cook',
    カレーを食べた: 'eat', 皿を洗った: 'clean', 顔を洗った: 'bath', なにもしなかった: 'nothing', なんもしてへん: 'nothing', 宿題を始めた: 'study',
    ふられた: 'heartbreak', 笑った: 'laugh', スマホを見すぎた: 'screen', このアプリを開いた: 'open', まばたきした: 'blink', くつ下をはいた: 'dress', 蛇を見た: 'other',
  };
  for (const [deed, id] of Object.entries(cases)) assert.equal(topicOf(deed).id, id, deed);
});

test('えらべる言葉は、ぜんぶ専用のネタを持つ', () => {
  for (const c of CHIPS) assert.notEqual(topicOf(c).id, 'other', c);
});

test('ネタ帳の絵と話し手が、すべて実在する', () => {
  for (const t of TOPICS) {
    assert.ok(PROP_IDS.includes(t.prop), t.prop);
    assert.ok(t.heads.length >= 3 && t.body.length >= 1, t.id);
    for (const [cast] of t.say) assert.ok(cast === 'prop' || CAST[cast], `${t.id}: ${cast}`);
    for (const h of t.heads) assert.ok([...h].length <= 13, `長すぎる見出し: ${h}`);
  }
});

test('同じ種なら同じ号外、ちがう種ならいろいろ', () => {
  const a = compose({ name: 'みかん', deed: '水を飲んだ', seed: 5 });
  assert.deepEqual(a, compose({ name: 'みかん', deed: '水を飲んだ', seed: 5 }));
  const lines = new Set();
  for (let s = 0; s < 60; s++) {
    const x = compose({ name: '', deed: '蛇を見た', seed: s * 7919 });
    assert.equal(x.reacts.length, 3);
    assert.equal(new Set(x.reacts.map((r) => r.line)).size, 3);
    lines.add(x.head + x.note);
  }
  assert.ok(lines.size > 25);
});

test('続けて同じネタを出さない', () => {
  let avoid = [];
  let prev = null;
  for (let i = 0; i < 40; i++) {
    const x = compose({ name: '', deed: '起きた', seed: i * 104729, avoid });
    if (prev) {
      assert.notEqual(x.head, prev.head);
      assert.notEqual(x.note, prev.note);
      assert.notEqual(x.ad.text, prev.ad.text);
    }
    prev = x;
    avoid = [x.head, x.sub, x.note, x.ad.text];
  }
});

test('呼び名と、入力の整え', () => {
  assert.equal(honor('みかん'), 'みかんさん');
  assert.equal(honor('田中部長'), '田中部長');
  assert.equal(honor('  '), '名もなき阿呆さん');
  assert.equal(tidyDeed('  水を　飲んだ！！ '), '水を 飲んだ');
  assert.equal(tidyDeed('「はい」と言った。'), '『はい』と言った');
  assert.equal([...tidyDeed('あ'.repeat(50))].length, 24);
});

test('高さは、目印どおりに増えていく', () => {
  for (let i = 1; i < LANDMARKS.length; i++) assert.ok(LANDMARKS[i].m > LANDMARKS[i - 1].m);
  for (let p = 0.5; p <= TOP; p += 0.5) assert.ok(metersAt(p) > metersAt(p - 0.5));
  assert.equal(altitudeOf(6), '634m');
  assert.equal(altitudeOf(7), '3.8km');
  assert.equal(altitudeOf(10), '38万km');
  assert.equal(altitudeOf(14), '250万光年');
  assert.equal(altitudeOf(15), '465億光年');
  assert.equal(altitudeOf(TOP), '測定不能');
  assert.equal(landmarkAt(0).id, 'ground');
  assert.equal(landmarkAt(TOP).id, 'outside');
  assert.equal(bigNumber(1.2e8), '1.2億');
  assert.equal(formatAltitude(4), '4m');
});

test('胴上げの報告', () => {
  assert.match(tossReport({ p: 10.2, landmark: '月', altitude: '60万km', perfect: 2 }), /月を越え、60万km/);
  assert.match(tossReport({ p: TOP, landmark: '画面の外', altitude: '測定不能', perfect: 4 }), /測定不能/);
});

test('縦書き: 数字と単位', () => {
  assert.equal(forVertical('2026年12月25日'), '二〇二六年十二月二十五日');
  assert.equal(forVertical('38万km'), '三十八万キロ');
  assert.equal(forVertical('3.8km'), '三・八キロ');
  assert.equal(forVertical('634m'), '六三四メートル');
  assert.equal(forVertical('10m'), '十メートル');
  assert.equal(forVertical('えらい!'), 'えらい！');
});

test('縦書き: 句読点や閉じかっこが行頭に来ない', () => {
  const text = 'えらいこっちゃ、「よう」。踊る阿呆に、見る阿呆。「同じ阿呆なら」踊らな、そんそん！';
  for (let n = 4; n <= 14; n++) {
    const ls = wrap(text, n);
    assert.equal(ls.join(''), text);
    for (const l of ls) {
      assert.ok(!/^[、。」！っ]/.test(l), `${n}: ${l}`);
      assert.ok([...l].length <= n + 1);
    }
  }
});

test('休んでも、ほめる。続けた日数は責めない', () => {
  assert.match(greeting({ hour: 9, daysAway: 5, count: 3 }), /5日ぶり.*よう休んだ/);
  for (let h = 0; h < 24; h++) assert.match(greeting({ hour: h, daysAway: 0, count: 0 }), /！/);
  let prev = '';
  for (const n of [0, 1, 3, 7, 15, 30, 60, 100, 200]) {
    assert.notEqual(troupeName(n), prev);
    prev = troupeName(n);
  }
});

test('Claude記者の原稿は、使える欄だけ採用する', () => {
  const art = compose({ name: 'み', deed: '起きた', seed: 1 });
  assert.equal(merge(art, null), art);
  const m = merge(art, { head: '布団、涙の会見', sub: 'あ'.repeat(40), body: 5, reacts: [{ title: 'まくら', line: 'ずっと味方です' }], ad: { label: '求人' } });
  assert.equal(m.head, '布団、涙の会見');
  assert.equal(m.sub, art.sub);
  assert.equal(m.body, art.body);
  assert.deepEqual(m.reacts, art.reacts);
  assert.deepEqual(m.ad, art.ad);
  assert.match(prompt({ name: 'み', deed: '起きた' }), /<deed>起きた<\/deed>/);
});

test('sw.js の一覧に、過不足がない', async () => {
  const sw = await readFile(new URL('sw.js', ROOT), 'utf8');
  const listed = [...sw.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]).filter((p) => p !== './');
  const walk = async (d) => (await Promise.all((await readdir(new URL(d, ROOT), { withFileTypes: true })).map((e) => (e.isDirectory() ? walk(`${d}${e.name}/`) : [`${d}${e.name}`])))).flat();
  const files = (await walk('./')).filter((p) => p !== './sw.js' && p !== './README.md');
  assert.deepEqual([...new Set(listed)].sort(), files.sort());
});
