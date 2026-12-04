// 攻撃先の見込みの数に、何の数かを小さく添える（ゲージ・HP。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('見込みの数の見出し', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes(`'<div class="est"><small class="ek">ゲージ</small>' + Math.round(r.kNow)`));
  assert.ok(ui.includes(`'　<small class="ek">HP</small>-' + Math.round(r.dmg)`));
  assert.ok(html.includes('#battle.hd .hdu .lab .est .ek{'));
});
