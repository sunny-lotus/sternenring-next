import test from 'node:test'; import assert from 'node:assert/strict';
import { startLoop } from '../src/core/loop.js';
test('1コマでまちがいが起きても、次のコマは来る', () => {
  const q = []; globalThis.requestAnimationFrame = (f) => q.push(f); let n = 0, up = 0;
  const l = startLoop(() => { up++; }, () => { if (++n === 1) throw new Error('描けない'); }); const t = performance.now();
  assert.throws(() => q.shift()(t + 20)); assert.equal(q.length, 1); q.shift()(t + 40); assert.equal(n, 2); assert.ok(up >= 1 && up <= 3); l.stop(); q.shift()(t + 60); assert.equal(n, 2); assert.equal(q.length, 0); delete globalThis.requestAnimationFrame;
});
