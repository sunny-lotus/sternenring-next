// 攻撃先のボタンに合わせたら、その敵の名札を金色に光らせる（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('攻撃先の名札が光る', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(ui, /function aimHint\(el\) \{/);
  assert.match(ui, /el\.scrollIntoView\(\{ block: 'nearest' \}\); \}\r?\n      aimHint\(el\);/);
  assert.ok(ui.includes("document.getElementById('u-' + id); if (u) u.classList.add('aimed');"));
  assert.ok(html.includes('#battle.hd .hdu.aimed .lab .nm{'));
});
