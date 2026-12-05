// 本棚：開いた時から「つぎに読む」本を選んでおく（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('本棚を開いたら、つぎに読む本を選ぶ', async () => {
  const sh = await readFile(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
  assert.ok(sh.includes("if (!document.body.classList.contains('touch-ui')) { const st = /** @type {HTMLElement|null} */ (nx || box.querySelector('.sh-list button')); st?.focus({ preventScroll: true });"));
});

test('選んだ本が少しはみ出すだけなら送らず、題を切らない（2026-12-05）', async () => {
  const { pickScroll } = await import('../src/ui/shelf.js');
  assert.equal(pickScroll(285, 372, 13, 362), 'none', 'スマホ横で 10px ほどはみ出す時は送らない');
  assert.equal(pickScroll(400, 470, 13, 362), 'center', '大きく外れていれば、まん中まで送る');
  assert.equal(pickScroll(-20, 40, 13, 362), 'center', '上に外れていれば送る');
  assert.equal(pickScroll(100, 160, 13, 362), 'none');
});
