import test from 'node:test'; import assert from 'node:assert/strict';
import { flockStart, flockStep, flockAt, FLOCK_NEAR } from '../src/core/flock.js';
const rng = (s = 5) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const beds = Array.from({ length: 24 }, (_, i) => ({ x: (i % 6) * 1.2, y: Math.floor(i / 6), up: 0.9 }));
test('1つの穂に1匹。人が来ると近くの蝶だけ飛び立ち、離れた空いた穂へおりる', () => {
  const r = rng(), L = flockStart(beds, 8, r); assert.equal(new Set(L.map((l) => l.bed)).size, 8);
  const me = { ...beds[L[0].bed] }, was = L.map((l) => l.bed), near = L.map((l) => Math.hypot(beds[l.bed].x - me.x, beds[l.bed].y - me.y) <= FLOCK_NEAR);
  flockStep(L, beds, [me], 10, r); L.forEach((l, i) => assert.equal(l.bed !== was[i], near[i])); assert.equal(new Set(L.map((l) => l.bed)).size, 8);
  assert.ok(Math.hypot(beds[L[0].bed].x - me.x, beds[L[0].bed].y - me.y) > 2.2);
  const mid = flockAt(L[0], beds, L[0].t0 + L[0].dur / 2), end = flockAt(L[0], beds, 99); assert.ok(mid.fly && mid.h > 1.8); assert.ok(!end.fly); assert.ok(Math.abs(end.x - beds[L[0].bed].x) < 1e-9 && Math.abs(end.h - 0.9) < 1e-6);
});
test('だれも歩いていなければ、とまったまま。飛んでいる途中は、行き先を変えない', () => {
  const r = rng(9), L = flockStart(beds, 5, r), was = JSON.stringify(L); flockStep(L, beds, [], 10, r); assert.equal(JSON.stringify(L), was);
  const me = beds[L[0].bed]; flockStep(L, beds, [me], 10, r); const to = L[0].bed; flockStep(L, beds, [beds[to]], 10.5, r); assert.equal(L[0].bed, to);
});
test('花より多くは出ない', () => { assert.equal(flockStart(beds.slice(0, 3), 8, rng()).length, 3); });
test('飛び立つ近さを広げると、遠くの人にも気づく（石の柱の小鳥）', () => {
  const tops = [{ x: 0, y: 0, up: 2 }, { x: 6, y: 0, up: 3 }], L = flockStart(tops, 1, () => 0), me = [{ x: 2, y: 0 }];
  flockStep(L, tops, me, 10, () => 0); assert.equal(L[0].bed, 0);
  flockStep(L, tops, me, 10, () => 0, 2.4); assert.equal(L[0].bed, 1);
});
