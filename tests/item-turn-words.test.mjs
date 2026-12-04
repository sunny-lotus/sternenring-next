// 持ち物の説明：「使うとその人の番を1回使う」は「使う」が重なる→「使うと、その人の番はそれで終わる」（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('持ち物の説明で「使う」を重ねない', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(!ui.includes('使うとその人の番を1回使う'));
  assert.equal(ui.split('使うと、その人の番はそれで終わる。').length - 1, 2);
});
