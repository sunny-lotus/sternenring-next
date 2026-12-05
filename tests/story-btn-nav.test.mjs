import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// 2026-12-05 サニー「本棚のボタンいらない」：本棚のボタンは消し、会話の記録だけ。キー・パッドで選べる（data-nav）
test('会話の記録に data-nav・本棚のボタンは無い', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(!ui.includes("b.id = 'storyBtn'"));
  assert.ok(ui.includes("lg.className = 'btn mini story-btn'; lg.setAttribute('data-nav', '');"));
});
