import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { DEER_AT, DEER_LOOK, DEER_FLEE, deerStart, deerStep } from '../src/core/deer.js';
const run = (d, sec, people, calm) => { for (let i = 0; i < sec * 20; i++) deerStep(d, 0.05, people, calm); return d; };
const at = DEER_AT['meadow-s'], by = (r) => [{ x: at.home[0] - r, y: at.home[1] }];
test('鹿：だれもいないと、食べる所のまわりにいて、食べる・見る・歩くをくり返す', () => {
  const d = deerStart(at), poses = new Set(); for (let i = 0; i < 40; i++) { run(d, 1, []); poses.add(d.pose); assert.ok(Math.abs(d.x - at.home[0]) < 1.5 && d.alpha === 1); }
  assert.ok(poses.has('graze') && poses.has('stand'));
});
test('鹿：近づくと顔を上げてこちらを見る。もっと近づくと森へ逃げて消える。人がいる間はもどらず、はなれるともどる', () => {
  const d = run(deerStart(at), 1, by(DEER_LOOK - 0.5)); assert.equal(d.mode, 'look'); assert.equal(d.dir, -1);
  run(d, 4, by(DEER_FLEE - 0.5)); assert.equal(d.mode, 'gone'); assert.equal(d.alpha, 0);
  run(d, 60, by(2)); assert.equal(d.mode, 'gone');
  run(d, 12, []); assert.equal(d.mode, 'feed'); assert.equal(d.alpha, 1);
});
test('鹿：動きを減らす設定では、はねずに、その場でうすくなる', () => {
  const d = run(deerStart(at), 0.4, by(1), true); assert.equal(d.hop, 0); assert.equal(d.x, at.home[0]); assert.ok(d.alpha < 1); run(d, 2, by(1), true); assert.equal(d.alpha, 0);
});
test('鹿のいる所は、歩ける地面の上', () => { for (const [id, q] of Object.entries(DEER_AT)) { const m = JSON.parse(readFileSync(new URL(`../data/maps/${id}.json`, import.meta.url), 'utf8')); for (const [x, y] of [q.home, [q.home[0] - 1.3, q.home[1]], q.out]) assert.equal(m.legend[m.collision[Math.floor(y)][Math.floor(x)]], 'floor', `${id} ${x},${y}`); } });
