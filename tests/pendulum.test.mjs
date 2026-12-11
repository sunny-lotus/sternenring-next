import test from 'node:test'; import assert from 'node:assert/strict';
import { swingStep, SWING_MAX } from '../src/core/pendulum.js';
const run = (s, sec, dt, push = 0) => { let top = 0; for (let t = 0; t < sec; t += dt) { s = swingStep(s, dt, push); top = Math.max(top, Math.abs(s.a)); } return { s, top }; };
test('押した向きにゆれはじめ、20秒ほどでほとんど止まる', () => { const p = run({ a: 0, v: 0 }, 0.4, 1 / 60, 5); assert.ok(p.s.a > 0.1); const q = run(p.s, 20, 1 / 60); assert.ok(q.top > 0.2 && Math.abs(q.s.a) < 0.03 && Math.abs(q.s.v) < 0.06); });
test('押していなければ、止まったまま', () => assert.deepEqual(swingStep({ a: 0, v: 0 }, 0.1, 0), { a: 0, v: 0 }));
test('コマが遅くても大きくなっていかず、押しつづけても上限をこえない', () => { const slow = run({ a: 0.4, v: 0 }, 20, 0.1); assert.ok(slow.top <= 0.41 && Math.abs(slow.s.a) < 0.05); assert.ok(run({ a: 0, v: 0 }, 5, 0.1, 40).top <= SWING_MAX); });
