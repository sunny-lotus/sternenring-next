// メニューの「本棚」「会話の記録」もキー・パッドで選べる（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('本棚と会話の記録に data-nav', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("b.className = 'btn mini story-btn'; b.setAttribute('data-nav', '');"));
  assert.ok(ui.includes("lg.className = 'btn mini story-btn'; lg.setAttribute('data-nav', '');"));
});
