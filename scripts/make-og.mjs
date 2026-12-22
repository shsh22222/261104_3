// リンクを貼ったときに出る絵（app/icons/og.jpg、1200×630）を、アプリの景色そのものから撮る。
// 使い方: node scripts/make-og.mjs （Playwright の Chromium が要る）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { start } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await start(0);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', locale: 'ja-JP', reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-23T21:00:00') });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.evaluate(async () => {
    const { mountScene } = await import('./js/scene.js');
    document.querySelectorAll('canvas.scene').forEach((x) => x.remove()); // はじめの画面の景色
    document.getElementById('view').remove();
    document.querySelector('.tabbar').remove();
    mountScene(() => ({ rest: 430, full: 200 }), { date: new Date() });
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;display:grid;align-content:center;justify-items:center;gap:14px;padding-bottom:150px;font-family:var(--f-display);color:#f4efe2;text-shadow:0 2px 24px rgba(5,10,18,.8)';
    box.innerHTML = '<div style="font-size:150px;line-height:1">ゆ</div><div style="font-size:44px;letter-spacing:.14em">スマホを、温泉にする。</div>';
    document.body.append(box);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: fileURLToPath(new URL('../app/icons/og.jpg', import.meta.url)), type: 'jpeg', quality: 86 });
} finally {
  await browser.close();
  server.close();
}
