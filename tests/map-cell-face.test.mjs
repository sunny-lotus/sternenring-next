// 地図の全体図：メインの羽根ペンの左に、相手の顔の丸（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('全体図の升に相手の顔', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes("((T.pins || {})[c.id] || []).filter(function (pn) { if (!pn.main || !pn.face || fSeen[pn.face.src]) return false;"));
  assert.ok(ui.includes('.slice(0, 3).map(function (pn) { return pn.face; });'));
  assert.ok(ui.includes('<g class="tm-face"><clipPath id='));
  assert.match(html, /js\/ui\.js\?v=p\d+/); // 版の番号はそのあとも上がる
});
