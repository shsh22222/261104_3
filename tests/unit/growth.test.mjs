// 第5回で加わった純粋関数: おすそわけのリンク、今日の一湯、湯の時刻、湯札の折り返し。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeGift, decodeGift, giftUrl, GIFT_MAX } from '../../app/js/lib/gift.js';
import { pickToday, daysAgo, LETTER_DAYS } from '../../app/js/lib/today.js';
import { buildDailyICS } from '../../app/js/lib/ics.js';
import { shareBase, PUBLIC_URL } from '../../app/js/lib/links.js';

const DAY = 86400000;

test('おすそわけ: 一行と色が、リンクを往復する', () => {
  const code = encodeGift({ text: '湯気の向こうで、猫が月を数えていた', color: '#E8C654', colorName: '柚子' });
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeGift(code), { text: '湯気の向こうで、猫が月を数えていた', color: '#e8c654', colorName: '柚子' });
});

test('おすそわけ: 長すぎる一行は切り、おかしなものは受け取らない', () => {
  const long = 'あ'.repeat(300);
  assert.equal([...decodeGift(encodeGift({ text: long })).text].length, GIFT_MAX);
  assert.equal(decodeGift(''), null);
  assert.equal(decodeGift('!!!!'), null);
  assert.equal(decodeGift('abcd'), null);
  const bad = Buffer.from(JSON.stringify({ v: 1, t: '<img src=x onerror=alert(1)>', c: 'red' })).toString('base64url');
  const g = decodeGift(bad);
  assert.equal(g.text, '<img src=x onerror=alert(1)>'); // 文字として扱う（textContent で入れる）
  assert.equal(g.color, '#7aa6a1'); // 色は #rrggbb だけ
  const ctrl = Buffer.from(JSON.stringify({ v: 1, t: 'a‮b\u0000c' })).toString('base64url');
  assert.equal(decodeGift(ctrl).text, 'a b c');
  const empty = Buffer.from(JSON.stringify({ v: 1, t: '   ' })).toString('base64url');
  assert.equal(decodeGift(empty), null);
  const wrongV = Buffer.from(JSON.stringify({ v: 2, t: 'x' })).toString('base64url');
  assert.equal(decodeGift(wrongV), null);
});

test('おすそわけ: リンクは宿の URL の # の後ろに入る', () => {
  const url = giftUrl('https://example.com/yu/#home', { text: '雨', color: '#2f4f79' });
  assert.match(url, /^https:\/\/example\.com\/yu\/\?openExternalBrowser=1#gift-[A-Za-z0-9_-]+$/);
  assert.equal(shareBase(true, 'https://claude.ai/x#a'), PUBLIC_URL);
  assert.equal(shareBase(false, 'https://example.com/yu/#home'), 'https://example.com/yu/');
});

test('今日の一湯: 3日以上前の湯の花があれば便り、なければ湯けむりか時刻の湯', () => {
  const now = new Date(2026, 11, 11, 21).getTime();
  const tb = { name: '寝湯' };
  assert.deepEqual(pickToday({ seeds: [], works: [], now, timeBath: tb }), { kind: 'yuge' });
  const fresh = [{ id: 'a', t: now - DAY, text: '新しい' }];
  assert.deepEqual(pickToday({ seeds: fresh, works: [], now, timeBath: tb }), { kind: 'bath', bath: tb });
  const old = [...fresh, { id: 'b', t: now - (LETTER_DAYS + 2) * DAY, text: '古い' }];
  // 便りは一日おき（2026-12-11 は届く日、翌日は届かない日）
  const p = pickToday({ seeds: old, works: [], now, timeBath: tb });
  assert.equal(p.kind, 'letter');
  assert.equal(p.seed.id, 'b');
  assert.equal(p.days, LETTER_DAYS + 2);
  assert.equal(pickToday({ seeds: old, works: [], now: now + DAY, timeBath: tb }).kind, 'bath');
  assert.equal(pickToday({ seeds: old, works: [], now: now + 2 * DAY, timeBath: tb }).kind, 'letter');
  // おすそわけは、昔の自分からの便りにはしない
  const gifted = [{ id: 'g', t: now - 9 * DAY, text: 'もらった', from: 'gift' }];
  assert.equal(pickToday({ seeds: gifted, works: [], now, timeBath: tb }).kind, 'bath');
  // 同じ日は同じ便り
  const many = [0, 1, 2, 3].map((i) => ({ id: 'o' + i, t: now - (10 + i) * DAY, text: String(i) }));
  assert.equal(pickToday({ seeds: many, now, timeBath: tb }).seed.id, pickToday({ seeds: many, now: now + 3600000, timeBath: tb }).seed.id);
});

test('今日の一湯: 「○日前」の言い方', () => {
  assert.equal(daysAgo(3), '3日前');
  assert.equal(daysAgo(20), '2週間前');
  assert.equal(daysAgo(95), '3か月前');
  assert.equal(daysAgo(400), '1年前');
});

test('湯の時刻: 毎日くり返す予定。過ぎた時刻なら明日から', () => {
  const ics = buildDailyICS({ hour: 21, minute: 30, appUrl: 'https://example.com/yu/', now: new Date(2026, 11, 10, 22, 0) });
  assert.match(ics, /RRULE:FREQ=DAILY/);
  assert.match(ics, /DTSTART:20261211T213000/);
  assert.match(ics, /URL:https:\/\/example\.com\/yu\/#home/);
  assert.match(ics, /BEGIN:VALARM/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  const morning = buildDailyICS({ hour: 7, minute: 0, now: new Date(2026, 11, 10, 6, 0) });
  assert.match(morning, /DTSTART:20261210T070000/);
  assert.doesNotMatch(morning, /URL:/);
  const clamp = buildDailyICS({ hour: 30, minute: -5, now: new Date(2026, 11, 10, 6, 0) });
  assert.match(clamp, /DTSTART:20261210T230000/);
});
