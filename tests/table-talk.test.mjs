import test from 'node:test';
import assert from 'node:assert/strict';
import { tablePairs, tableTalk } from '../src/core/table-talk.js';
test('食卓の会話：同じ卓で向かい合う人どうしだけが組になる', () => {
  const L = [{ x: 5.55, z: 9, dir: 'right' }, { x: 11.45, z: 9, dir: 'left' }, { x: 15.55, z: 10, dir: 'right' }, { x: 19.45, z: 10, dir: 'left' }, { x: 20.55, z: 12, dir: 'right' }, { x: 8.5, z: 10.3, dir: 'up' }];
  assert.deepEqual(tablePairs(L), [1, 0, 3, 2, -1, -1]);
});
test('食卓の会話：話す番は重ならず、傾きは 0〜1 の中で、切れ目なく動く', () => {
  for (const side of [-1, 0, 1]) { let p = tableTalk(0, side).lean; for (let t = 0.02; t < 28; t += 0.02) { const { lean, shake } = tableTalk(t, side); assert.ok(lean >= 0 && lean <= 1 && shake >= 0 && shake <= 1); assert.ok(Math.abs(lean - p) < 0.12, `${side} ${t}`); p = lean; } }
  assert.ok(tableTalk(2, 0).lean > 0.3 && tableTalk(6.6, 1).lean > 0.3); assert.equal(tableTalk(12, 0).lean, 0);
});
