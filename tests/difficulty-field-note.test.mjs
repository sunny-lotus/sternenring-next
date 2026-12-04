// 設定の「難しさ」：フィールドでは「相談の試算と同じ数値」などの作り手のメモでなく、遊ぶ人向けの言葉を出す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('難しさ：フィールドでは fnote を出す', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const data = await readFile(new URL('../battle/js/data.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('(FIELD && list[k].fnote || list[k].note)'));
  assert.match(data, /fnote: '敵は大技を溜めない。落ち着いて戦える'/);
  assert.match(data, /fnote: '敵が力を溜めて大技を撃つ。ブレイクさせると止められる'/);
});
