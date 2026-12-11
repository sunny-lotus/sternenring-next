import test from 'node:test'; import assert from 'node:assert/strict';
import { beeAt, BEE_TRIP } from '../src/core/beeline.js';
const hives = [{ x: 0, y: 0, h: 0.8 }, { x: 1, y: 0, h: 0.8 }], blooms = [{ x: 4, y: 2, h: 0.6 }, { x: -3, y: 1, h: 1 }, { x: 2, y: 3, h: 0.5 }], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.h - b.h);
test('巣から出て花にとまり、また巣へ帰る。とちゅうで急に飛ばない', () => {
  for (let i = 0; i < 6; i++) { let last = null, rests = 0, homes = 0; for (let t = 0; t < 60; t += 0.05) { const p = beeAt(i, t, hives, blooms);
    if (p?.rest) { rests++; assert.ok(blooms.some((b) => far(b, p) < 1e-9)); } if (!p) homes++; if (p && !last && t > 0) assert.ok(far(p, hives[i % 2]) < 0.4, '出てくるのは巣の口'); if (!p && last) assert.ok(far(last, hives[i % 2]) < 0.4, '消えるのも巣の口'); if (p && last) assert.ok(far(p, last) < 0.5); last = p; } assert.ok(rests && homes); }
});
test('行くたびに、ちがう花も選ぶ', () => { const L = BEE_TRIP.out + BEE_TRIP.sip + BEE_TRIP.back + BEE_TRIP.home, seen = new Set(); for (let n = 0; n < 12; n++) seen.add(beeAt(0, n * L + BEE_TRIP.out + 1, hives, blooms).x); assert.ok(seen.size > 1); });
test('巣や花がなければ、何も出ない', () => { assert.equal(beeAt(0, 1, [], blooms), null); assert.equal(beeAt(0, 1, hives, []), null); });
