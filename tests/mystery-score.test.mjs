// 2026-12-05 サニー「ミニゲーム系はみんなスコア的なものが欲しい」：推理の本にも点と格（キュー768）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mysteryScore } from '../src/core/book-puzzle.js';

test('推理の点：ヒントなし・まちがいなしは1000点の名探偵。ヒント・まちがい・当てずっぽうで減る', () => {
  assert.deepEqual(mysteryScore({ hints: 0, misses: 0 }), { score: 1000, rank: '名探偵', tier: 3 });
  assert.equal(mysteryScore({ hints: 1, misses: 1 }).score, 730);
  assert.equal(mysteryScore({ hints: 1, misses: 1 }).rank, '腕利き');
  assert.equal(mysteryScore({ hints: 0, misses: 0, guessed: true }).score, 750);
  assert.equal(mysteryScore({ hints: 9, misses: 9 }).score, 100, '100点より下にはしない');
  assert.equal(mysteryScore({ hints: 3, misses: 1 }).rank, '見習い');
});
