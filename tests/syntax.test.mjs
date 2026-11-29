// 文法の見張り（2026-11-30）：battle/js の古い形のファイル（import しないのでテストで読まれない）も、文法の誤りがあればテストで落とす。
// 注釈に命令を飲まれて閉じかっこが足りなくなり、メニューが開かなくなったことがあった
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../battle/js/', import.meta.url));

test('battle/js のどのファイルも、文法の誤りがない（node --check）', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 5);
  for (const f of files) {
    try { execFileSync(process.execPath, ['--check', dir + f], { stdio: 'pipe' }); }
    catch (e) { assert.fail(f + '：' + String(/** @type {any} */ (e).stderr || e).split('\n').slice(0, 4).join(' ')); }
  }
});
