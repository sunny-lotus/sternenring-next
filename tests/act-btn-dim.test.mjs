// 調べるボタン：前に人・物が無い時は薄く（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('前に何も無い時の調べるボタンは薄い', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#act-btn:not(.ready) { opacity: .45; }'));
  assert.ok(html.includes('#act-btn.ready { border-color:'));
});
