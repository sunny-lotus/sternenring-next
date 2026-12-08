import test from 'node:test';
import assert from 'node:assert/strict';
import { glanceDir, glancing } from '../src/core/glance.js';

test('見回す人は、左右の両方を見て、奥は向かない', () => {
  const seen = new Set(); for (let t = -5; t < 30; t += 0.1) seen.add(glanceDir(t));
  assert.deepEqual([...seen].sort(), ['down', 'left', 'right']);
});

test('旗がそろうあいだだけ見回し、ほかの話のあいだは相手を向く', () => {
  const g = { flags: { a: true, z: false }, dialogue: 'wait' };
  assert.equal(glancing(g, { a: true }, null), true);
  assert.equal(glancing(g, { a: true, z: true }, null), false);
  assert.equal(glancing(g, {}, null), false);
  assert.equal(glancing(g, { a: true }, { dialogue: 'wait' }), true);
  assert.equal(glancing(g, { a: true }, { dialogue: 'other' }), false);
  assert.equal(glancing(undefined, { a: true }, null), false);
});
