// 戦いの左上のボタン：「逃げる（試し）」の（試し）は作り手の言葉なので外す。逃げる仕組みは変えない（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('逃げるボタンの字', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('<button type="button" id="battle-back">逃げる</button>'));
  assert.ok(!main.includes('逃げる（試し）'));
});
