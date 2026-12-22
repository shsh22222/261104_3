// service worker のキャッシュ一覧に、アプリのファイルが漏れなく入っているか。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { moduleList } from '../../scripts/link-modules.mjs';

const APP = fileURLToPath(new URL('../../app', import.meta.url));

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

test('sw.js: すべての js / アイコンがキャッシュ対象に入っている（vendor は除く）', async () => {
  const sw = await readFile(join(APP, 'sw.js'), 'utf8');
  const files = (await walk(APP)).map((p) => './' + relative(APP, p).split('\\').join('/')).filter((p) => p !== './sw.js' && p !== './icons/og.jpg' && !p.startsWith('./vendor/')); // og.jpg は、リンクを貼られた先が読む絵
  const missing = files.filter((f) => !sw.includes(`'${f}'`));
  assert.deepEqual(missing, []);
});

test('sw.js: キャッシュ一覧に、存在しないファイルがない', async () => {
  const sw = await readFile(join(APP, 'sw.js'), 'utf8');
  const listed = [...sw.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
  const files = new Set((await walk(APP)).map((p) => './' + relative(APP, p).split('\\').join('/')));
  assert.deepEqual(listed.filter((f) => !files.has(f)), []);
});

test('index.html: はじめに読む js の一覧（modulepreload）に、漏れも余りもない', async () => {
  const html = await readFile(join(APP, 'index.html'), 'utf8');
  const linked = [...html.matchAll(/<link rel="modulepreload" fetchpriority="low" href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(linked, await moduleList(), 'node scripts/link-modules.mjs を実行してください');
});

test('index.html: リンクを貼られたときの題・説明・絵が、公開先の URL でそろっている', async () => {
  const html = await readFile(join(APP, 'index.html'), 'utf8');
  const { PUBLIC_URL } = await import('../../app/js/lib/links.js');
  for (const k of ['og:title', 'og:description', 'og:url', 'og:image']) assert.match(html, new RegExp(`property="${k}" content="[^"]+"`));
  assert.ok(html.includes(`property="og:image" content="${PUBLIC_URL}icons/og.jpg"`));
  const img = await readFile(join(APP, 'icons/og.jpg'));
  assert.deepEqual([...img.subarray(0, 3)], [0xff, 0xd8, 0xff]);
  assert.ok(img.length < 300000, '貼られた先で読めるよう、軽く');
});
