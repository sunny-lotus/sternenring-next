// 連携技の柱：まだ仲間でない人の名前と、その人との技の名前は「？？？」（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('連携技の柱で先の仲間を見せない', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("inMemL = function (c) { return !memB || !memB.length || memB.indexOf(c) >= 0; };"));
  assert.ok(ui.includes("LBL[c] = inMemL(c) ? SR.names[c] : '？？？';"));
  assert.ok(ui.includes("label: a.with.every(inMemL) ? SR.skillName(s) : '？？？'"));
});

test('連携技の親密度・一覧も、いまの仲間の分だけ', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("SR.LINK_MATES.filter(inMemK).map(function (c) {"));
  assert.ok(ui.includes("return SR.isLink(s) && SR.skills[s].with.every(inMemK);"));
});
