// 技の書：連携技がまだの間は、ナハトを刀剣術の頁から開く（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('ナハトの技の書：連携技がまだなら刀剣術から', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("if (id === 'N' && tab === 'common') tab = FIELD && !G.linkOpen() ? 'unique' : 'link';"));
  assert.ok(!ui.includes("if (id === 'N' && tab === 'common') tab = 'link';"));
});
