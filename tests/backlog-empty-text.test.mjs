// 会話の記録が空の時の文：記録はこの遊びのあいだだけなので「本をひらいてから」（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('空の時の文', async () => {
  const src = await readFile(new URL('../src/ui/backlog.js', import.meta.url), 'utf8');
  assert.ok(src.includes('<p class="bl-rest">本をひらいてから、まだだれとも話していない。</p>'));
  assert.ok(!src.includes('<p class="bl-rest">まだ、だれとも話していない。</p>'));
});
