import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestSpot, pointsGoal, fidget, glide, openness, GOAL_AFTER, FIDGET_AFTER } from '../src/core/idle-life.js';
import { gasps, gaspAt } from '../src/core/talk-gesture.js';

test('仲間が見る物：3マスの中でいちばん近い物。遠ければ見ない', () => {
  assert.deepEqual(nearestSpot([{ x: 9, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }], { x: 0, y: 0 }), { x: 1, y: 1 });
  assert.equal(nearestSpot([{ x: 4, y: 0 }], { x: 0, y: 0 }), null);
});
test('行き先を向くのは、長く止まった時だけ。向きっぱなしにはしない', () => {
  assert.ok(!pointsGoal(5) && pointsGoal(GOAL_AFTER + 1) && !pointsGoal(GOAL_AFTER + 5) && pointsGoal(GOAL_AFTER + 10));
});
test('しぐさ：5人とも別。同じ時に始まらず、終わりはもとの形にもどる', () => {
  const ids = ['nacht', 'volt', 'flare', 'serena', 'licht'], at = (t) => ids.map((i) => fidget(i, t));
  assert.ok(at(FIDGET_AFTER - 1).every((f) => !f)); assert.equal(fidget('npc', 99), null);
  const seen = new Set(); for (let t = FIDGET_AFTER; t < FIDGET_AFTER + 40; t += 0.05) { const on = at(t).filter(Boolean); assert.ok(on.length <= 1); on.forEach((f) => { seen.add(f.kind); assert.ok(f.k >= 0 && f.k <= 1); }); }
  assert.equal(seen.size, 5); assert.ok(fidget('volt', FIDGET_AFTER + 2.4 + 1.99).k < 0.01);
});
test('カメラ：なめらかに近づき、行きすぎない。広さは、せまい道で0、広場で1', () => {
  let v = 0; for (let i = 0; i < 600; i++) { const n = glide(v, 1, 1 / 60, 0.9); assert.ok(n >= v && n <= 1); v = n; } assert.equal(v, 1);
  assert.equal(openness((x, y) => Math.abs(y) < 2, 0, 0), 0); assert.equal(openness(() => true, 0, 0), 1);
});
test('おどろき：「えっ」や「！？」と、おどろいた顔。ふつうの大声では、はねない', () => {
  assert.ok(gasps('えっ、もう？') && gasps('なんだって！？') && gasps('ナハト……！', 'surprise'));
  assert.ok(!gasps('助かった！') && !gasps('……そうか') && !gasps('あの人を頼む')); assert.equal(gaspAt(0.6), 0);
});
