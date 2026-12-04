// 縦長の窓で攻撃先を選ぶ間は、大きな立ち絵を薄くする（敵と名札に重なっていた。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('縦長の攻撃先選びで立ち絵を薄く', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('@media (orientation:portrait){#battle.hd.m-target #cutin img{opacity:.18;'));
});
