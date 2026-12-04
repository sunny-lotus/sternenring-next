// 地図：メインの相手に立ち絵があれば、大きい区画の羽根ペンの横に顔の丸（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('地図の羽根ペンの横に顔', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(main.includes('main: !!q.main, ...(fp ? { face: faceCrop(fp, 22) } : {}) });'));
  assert.ok(ui.includes(`(pn.face ? '<i class="tm-bface" aria-hidden="true"`));
  assert.match(html, /\n\.tm-bface\{position:absolute;width:22px;height:22px;border-radius:50%;/);
});
