// 地図の大きい絵：「とじる」→「閉じる」（上の「閉じる」とそろえる。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('地図の大きい絵の閉じるボタン', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('class="tm-bclose" data-help="大きい絵を閉じて、地図にもどるよ。">閉じる'));
  assert.ok(!ui.includes('>とじる'));
});
