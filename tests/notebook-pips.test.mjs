// 推理の手帳：のこりの手掛かりを丸の印でも見せる（見つけた＝金・まだ＝点線。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('手掛かりの丸', async () => {
  const js = await readFile(new URL('../src/ui/notebook.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(js.includes('<i class="nb-pips" aria-hidden="true">${Array.from({ length: s.total }'));
  assert.ok(js.includes("i < s.found.length ? ' class=\"on\"' : ''"));
  assert.match(html, /#notebook \.nb-pips > i\.on \{ border: 1\.5px solid #8a5a22; background: #c9934a; \}/);
});
