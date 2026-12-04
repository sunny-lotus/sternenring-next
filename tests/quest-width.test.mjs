// 手記：PCの広い画面では札の幅をしぼって真ん中に（ボタンが文から離れすぎない。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('手記の幅は 860px まで', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /\nbody\.field-page #questBox\{width:100%;max-width:860px;margin-left:auto;margin-right:auto;box-sizing:border-box\}/);
});
