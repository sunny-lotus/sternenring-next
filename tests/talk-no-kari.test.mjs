// 会話の文の頭の「（仮）」は、遊ぶ人に出さない（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolveTalk } from '../src/core/talk.js';

test('文の頭の（仮）を外す', () => {
  assert.deepEqual(resolveTalk('（仮）露店の灯り。').map((l) => l.text), ['露店の灯り。']);
  assert.deepEqual(resolveTalk([{ who: 'エルゼ', text: '（仮）こんにちは' }]).map((l) => l.text), ['こんにちは']);
  assert.deepEqual(resolveTalk('灯り（仮）の話').map((l) => l.text), ['灯り（仮）の話']); // 頭だけ
});

test('いまの会話の文に、頭の（仮）が画面へ残らない', async () => {
  const d = JSON.parse(await readFile(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
  for (const [k, v] of Object.entries(d.lines)) for (const l of resolveTalk(v, { party: ['nacht', 'volt', 'flare', 'serena', 'licht'], rand: () => 0 })) assert.doesNotMatch(l.text, /^（仮）/, k);
});
