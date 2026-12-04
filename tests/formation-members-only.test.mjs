// 隊列：まだ仲間になっていない人は出さない（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('隊列は隊にいる人だけ', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("var memF = SR.fieldCtx && SR.fieldCtx.members, shown = 0;"));
  assert.ok(ui.includes("if (memF && memF.length && CODE[id] !== 'N' && memF.indexOf(CODE[id]) < 0) return '';"));
  assert.ok(ui.includes("<div class=\"fmi\">' + (no + 1) + '<small>' + (no === 0 ? '先頭' : '')"));
});
