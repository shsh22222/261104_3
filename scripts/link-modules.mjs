// index.html に、はじめに読む js の一覧（modulepreload）を書きこむ。
// これがないと、ブラウザは「読んでみて、次に要る js を知る」をくりかえし、遅い回線で待たせる。
// fetchpriority="low" は、先に styles.css を通して、最初のひとこまを遅らせないため。
// js を足し引きしたら: node scripts/link-modules.mjs （tests/unit/sw.test.mjs が漏れを検出する）
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(fileURLToPath(new URL('../app', import.meta.url)));

/** main.js から静的にたどれる js（app からの相対パス）。 */
export async function moduleList() {
  const seen = new Set();
  const visit = async (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const src = await readFile(file, 'utf8');
    for (const m of src.matchAll(/^(?:import|export)\s[^;]*?from\s+'(\.[^']+)'/gm)) await visit(resolve(dirname(file), m[1]));
  };
  await visit(join(APP, 'js/main.js'));
  return [...seen].map((f) => relative(APP, f).split('\\').join('/')).filter((f) => f !== 'js/main.js').sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = await readFile(join(APP, 'index.html'), 'utf8');
  const links = (await moduleList()).map((f) => `<link rel="modulepreload" fetchpriority="low" href="${f}">`).join('\n');
  await writeFile(join(APP, 'index.html'), html.replace(/<!-- preload:start -->[\s\S]*?<!-- preload:end -->/, `<!-- preload:start -->\n${links}\n<!-- preload:end -->`));
  console.log('modulepreload を書きこみました');
}
