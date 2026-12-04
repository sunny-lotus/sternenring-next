// 遊び方：作り手のメモ（試算の10倍）は町のメニューでは出さない（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('遊び方の作り手のメモを隠す', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<span class="devnote">HP・ダメージ・回復は試算の10倍で表示（比率は同じ）。</span>'));
  assert.ok(html.includes('body.field-page #pg-help .devnote{display:none}'));
  assert.ok(html.includes('body.field-page #pg-help .mbody>.small:first-child{display:none}'));
});
