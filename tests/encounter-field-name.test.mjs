// 町から入る戦いの始まりの帯：「通常戦（敵三体）」は作り手の呼び方なので、fname「三体の魔獣」を出す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('通常戦の帯の名前', async () => {
  const data = await readFile(new URL('../battle/js/data.js', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(data.includes("name: '通常戦（敵三体）', fname: '三体の魔獣',"));
  assert.ok(ui.includes("+ (FIELD && SR.encounters[encKey].fname || SR.encounters[encKey].name);"));
  assert.ok(ui.includes("logLine(coloTag + (FIELD && SR.encounters[encKey].fname || SR.encounters[encKey].name) + '／'"));
});
