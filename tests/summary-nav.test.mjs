// 畳んだ説明（details）も、メニューのキー・パッドで選べる（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('summary に data-nav', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /<summary>/);
  assert.ok(ui.includes("<details><summary data-nav>ほか'"));
  assert.ok(html.includes('summary[data-nav].focus{outline:2px solid #d9a441'));
});
