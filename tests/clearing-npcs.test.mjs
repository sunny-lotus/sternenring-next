// 奥の空き地（第1章 v07 CH1-04E）：エルゼと男は、深い森に入ってから見つけるまでのあいだだけ立つ（showWhen。2026-12-06）
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';

const ids = (flags) => {
  const d = loadAll(), record = createRecord(); Object.assign(record.flags, flags);
  const field = createField({ maps: d.maps, collision: d.collision, world: { ...d.world, start: { map: 'erde-mori-4', x: 7, y: 7, dir: 'up' } }, party: d.ledger.party, record });
  return field.view().npcs.map((n) => n.id);
};

test('奥の空き地：深い森に入るとエルゼと男がいて、男を退けたらいなくなる', () => {
  assert.deepEqual(ids({}).filter((i) => /story-(helper|man)/.test(i)), [], '深い森に入る前はいない');
  const on = ids({ 'story.erde.deep': true });
  assert.ok(on.includes('story-helper') && on.includes('story-man'), '深い森に入ったら二人が立つ');
  assert.ok(ids({ 'story.erde.deep': true, 'story.erde.caught': true }).includes('story-man'), '見つけた吹き出しのあいだも立っている');
  assert.deepEqual(ids({ 'story.erde.deep': true, 'story.erde.caught': true, 'story.erde.won': true }).filter((i) => /story-(helper|man)/.test(i)), [], '男を退けたらいなくなる');
});
