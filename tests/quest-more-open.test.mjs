// 手記：「ほか○つ済み」は押すと前の手順が開く（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('ほか○つ済みを開ける', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes(`'<li class="qmore"><details><summary data-nav>ほか' + (q.done.length - 2) + 'つ済み</summary><ul class="qd">' + q.done.slice(0, -2).map(`));
  assert.ok(html.includes('#questBox .qd li.qmore::before{content:none}'));
  assert.ok(html.includes('#questBox .qd li.qmore details[open] summary::after{content:'));
});
