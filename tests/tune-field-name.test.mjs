// 難しさ「試算どおり」は作り手の言葉。フィールド（町の設定・戦いの記録）では fname「おだやか」を見せる（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('難しさ：フィールドでは おだやか', async () => {
  const data = await readFile(new URL('../battle/js/data.js', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(data.includes("sandbox: { name: '試算どおり', fname: 'おだやか',"));
  assert.ok(ui.includes("'<b>' + (FIELD && list[k].fname || list[k].name) + '</b>"));
  assert.ok(ui.includes("(FIELD && SR.tunes[pick.tune].fname || SR.tunes[pick.tune].name), 's');"));
});
