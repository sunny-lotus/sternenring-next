// 手記：メインの目当ての横に、相手（立ち絵のある町の人）の顔の丸（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('目当ての相手の顔', async () => {
  const field = await readFile(new URL('../src/core/field.js', import.meta.url), 'utf8');
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(field.includes('x: e.x, y: e.y, id: e.id }'));
  assert.ok(main.includes("a.kind === 'portrait' && a.npc === id"));
  assert.ok(main.includes('.slice(0, 4).map((/** @type {any} */ p) => faceCrop(p, 26));'));
  assert.ok(ui.includes('(TM && TM.mainFaces || []).filter(Boolean).map('));
  assert.match(html, /#questBox \.qg \.qface\+\.qface\{margin-left:-10px\}/);
  assert.ok(ui.includes("if (q._map && faceH) h = h.replace('<b>目当て</b>', '<b>目当て</b>' + faceH);"));
  assert.match(html, /\n#questBox \.qg \.qface\{display:inline-block;width:26px;height:26px;border-radius:50%/);
});
