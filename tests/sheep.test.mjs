import test from 'node:test'; import assert from 'node:assert/strict';
import { sheepAt } from '../src/core/sheep.js';
const pen = { x0: 15, x1: 24, y0: 2.5, y1: 4.5 };
test('柵の中から出ず、急に飛ばず、となりのひつじと重ならない', () => { const was = []; for (let t = 0; t < 120; t += 0.05) { const all = [0, 1, 2, 3].map((i) => sheepAt(i, 4, t, pen)); all.forEach((s, i) => { assert.ok(s.x >= pen.x0 && s.x <= pen.x1 && s.y >= pen.y0 && s.y <= pen.y1); if (was[i]) assert.ok(Math.hypot(s.x - was[i].x, s.y - was[i].y) < 0.12); was[i] = s; if (i) assert.ok(s.x > all[i - 1].x); }); } });
test('人が近いと、歩いている時のほかは顔を上げて人を見る', () => { let seen = 0; for (let t = 0; t < 60; t += 0.5) { const s = sheepAt(1, 4, t, pen), q = sheepAt(1, 4, t, pen, [{ x: s.x + 1, y: s.y + 1 }]); if (!q.pose.startsWith('walk')) { assert.equal(q.pose, 'stand'); assert.equal(q.dir, 1); seen++; } } assert.ok(seen > 50); });
test('夜は眠り、動きを減らす設定では歩かない', () => { for (let t = 0; t < 40; t += 1) { assert.equal(sheepAt(2, 4, t, pen, [], true).pose, 'sleep'); assert.deepEqual(sheepAt(2, 4, t, pen, [], false, true), sheepAt(2, 4, 0, pen, [], false, true)); } });
