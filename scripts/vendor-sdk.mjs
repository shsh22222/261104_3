// Anthropic の公式 SDK（@anthropic-ai/sdk）を、ブラウザで読める1ファイルにまとめて app/vendor/ に置く。
// アプリ本体はビルド不要のまま。SDK は、利用者が帳場で自分の API キーを置いたときだけ読み込まれる。
// 使い方: npm install && npm run vendor:sdk
import { writeFile, readFile, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const entry = `${ROOT}/scripts/.sdk-entry.mjs`;
const out = `${ROOT}/app/vendor/anthropic-sdk.js`;

const pkg = JSON.parse(await readFile(`${ROOT}/node_modules/@anthropic-ai/sdk/package.json`, 'utf8'));
await writeFile(entry, "export { default as Anthropic } from '@anthropic-ai/sdk';\n");
await mkdir(`${ROOT}/app/vendor`, { recursive: true });
try {
  execFileSync(
    'npx',
    [
      '--yes',
      'esbuild@0.24.2',
      entry,
      '--bundle',
      '--format=esm',
      '--platform=browser',
      '--minify',
      '--target=es2020',
      '--legal-comments=none',
      `--banner:js=/*! @anthropic-ai/sdk ${pkg.version} (MIT License, Copyright Anthropic, PBC) — bundled for the browser by scripts/vendor-sdk.mjs */`,
      `--outfile=${out}`,
    ],
    { stdio: 'inherit', cwd: ROOT },
  );
} finally {
  await rm(entry, { force: true });
}
console.log(`vendored @anthropic-ai/sdk ${pkg.version} → app/vendor/anthropic-sdk.js`);
