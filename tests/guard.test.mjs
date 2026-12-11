import test from 'node:test'; import assert from 'node:assert/strict';
import { createGuard } from '../src/core/guard.js';
test('1つがまちがえても、ほかは動く。3回つづいたら休み、地図を開き直すとまたためす', () => {
  let a = 0, ok = 0; const warned = [], g = createGuard({ warn: (n) => warned.push(n) }), bad = () => { a++; throw new Error('ez がない'); };
  for (let i = 0; i < 5; i++) { g.run('火', bad); g.run('鳥', () => { ok++; }); }
  assert.equal(a, 3); assert.equal(ok, 5); assert.deepEqual(warned, ['火']); assert.deepEqual(g.list(), [{ name: '火', text: 'ez がない', total: 3, resting: true }]);
  g.retry(); g.run('火', bad); assert.equal(a, 4); assert.equal(g.list()[0].resting, false);
});
test('まちがいが続かなければ休ませない', () => { const g = createGuard(); let n = 0; for (let i = 0; i < 10; i++) g.run('x', () => { if (n++ % 2) throw new Error('ときどき'); }); assert.equal(n, 10); assert.equal(g.list()[0].resting, false); });
