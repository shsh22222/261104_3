// えらいこっちゃのアイコンを、アプリと同じ絵の関数で描く。 node scripts/make-erai-icons.mjs
// （Playwright の Chromium が要る）
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { start } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const dir = fileURLToPath(new URL('../erai', import.meta.url));
const server = await start(0, dir);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/manifest.webmanifest`);
for (const [name, size, k] of [['icon-180', 180, 1], ['icon-192', 192, 1], ['icon-512', 512, 1], ['maskable-512', 512, 0.8]]) {
  const url = await page.evaluate(
    async ({ base, size, k }) => {
      const { drawDancer, HERO } = await import(`${base}/js/draw.js`);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      g.fillStyle = '#ffd21f';
      g.fillRect(0, 0, size, size);
      g.fillStyle = '#17348f';
      g.fillRect(0, size * 0.8, size, size);
      drawDancer(g, size / 2, size * (0.5 + 0.44 * k), size * 0.82 * k, HERO, { t: 0.5, pose: 'up', face: 'joy' });
      return c.toDataURL('image/png');
    },
    { base, size, k },
  );
  await writeFile(`${dir}/icons/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
server.close();
console.log('icons ok');
