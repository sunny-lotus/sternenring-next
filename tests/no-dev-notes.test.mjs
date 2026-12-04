// 遊ぶ人の画面に開発メモ（「どのクエストかは未定」「イベント未定」）を出さない（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('技の書：開発メモを画面に出さない', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(!ui.includes('（どのクエストかは未定）。札を押す'));
  assert.ok(ui.includes("FIELD ? 'まだ開いていない' : 'イベント未定'"));
});
