// 屋台の手伝いの点数（2026-12-05 サニー「ミニゲーム系はみんなスコア的なものが欲しい」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newStall, tick, take, flavor, serve, stallRank, stallTier, PTS_PER_STICK, SPEED_MAX, SPEED_STEP, MISS_PTS } from '../src/core/stall-serve.js';

test('渡した串1本100点＋早さの点（すぐなら150、1秒ごとに10へる）', () => {
  const s = newStall();
  take(s, 'pork'); flavor(s, 'salt'); assert.ok(serve(s, 0));
  assert.equal(s.score, PTS_PER_STICK + SPEED_MAX);
  const s2 = newStall(); tick(s2, 4200); take(s2, 'pork'); flavor(s2, 'salt'); serve(s2, 0);
  assert.equal(s2.gain.speed, SPEED_MAX - 4 * SPEED_STEP);
});

test('まちがえて渡そうとすると30点へる（0より下にはならない）', () => {
  const s = newStall();
  take(s, 'chicken'); flavor(s, 'salt'); assert.equal(serve(s, 0), false);
  assert.equal(s.score, 0); assert.equal(s.mistakes, 1);
  s.score = 100; serve(s, 0); assert.equal(s.score, 100 - MISS_PTS);
});

test('格：見習い・一人前・屋台の名人', () => {
  assert.equal(stallRank(0), '見習い'); assert.equal(stallRank(900), '一人前'); assert.equal(stallRank(1500), '屋台の名人');
  assert.deepEqual([stallTier(10), stallTier(1000), stallTier(1800)], [1, 2, 3]);
});
