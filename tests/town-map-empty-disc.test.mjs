// 地図：羽根ペンの下じきは、羽根ペンがある区画だけ（店の札だけの区画に空の白い丸が出ていた。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('地図の空の白い丸を出さない', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("((m.main || m.sub) && tile"));
  assert.ok(!ui.includes("(icons && tile ? '<rect x=\""));
});
