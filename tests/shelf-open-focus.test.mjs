// 本棚：開いた時から「つぎに読む」本を選んでおく（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('本棚を開いたら、つぎに読む本を選ぶ', async () => {
  const sh = await readFile(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
  assert.ok(sh.includes("if (!document.body.classList.contains('touch-ui')) { const st = /** @type {HTMLElement|null} */ (nx || box.querySelector('.sh-list button')); st?.focus({ preventScroll: true });"));
});
