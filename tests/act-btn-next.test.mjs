// 調べるボタン：会話の途中は「次へ」と濃く出す（押すと会話が進む。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('会話の途中は「次へ」', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("const want = field.state.message ? 'next' : fv.facing;"));
  assert.ok(main.includes("actFacing === 'next' ? '次へ' : '調べる'"));
});
