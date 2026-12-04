// 技の書（刀剣術など）：フィールドでは、まだ覚えていない札に「イベントで覚える」をくり返さない（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('まだ覚えていない札の字をくり返さない', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("(start ? '<span class=\"st\">最初から</span>' : !TRY && FIELD && !got ? ''"));
  assert.ok(ui.includes('サブクエスト・イベントで増える。札を押す'));
});
