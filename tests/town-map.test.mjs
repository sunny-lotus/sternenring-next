// 町の地図（2026-11-30）：出入口のつながりから区画をマス目に並べる。ぶつからない・となりどうしが実際につながっている・建物の中からは外の区画が分かる
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { townLayout, outsideOf } from '../src/core/town-map.js';

const d = loadAll();

test('ノルンの9つの区画が、ぶつからずに 3×3 に並ぶ（中央広場がまん中、銀鹿亭前は西の通りの南）', () => {
  const L = townLayout(d.maps, { center: 'norn-square', prefix: 'norn-' });
  const at = Object.fromEntries(L.cells.map((c) => [c.id, [c.x, c.y]]));
  const keys = L.cells.map((c) => c.x + ',' + c.y); assert.equal(new Set(keys).size, keys.length, 'マスがぶつからない');
  assert.deepEqual(at['norn-square'], [0, 0]);
  assert.deepEqual(at['norn-north-gate'], [0, -1]); assert.deepEqual(at['norn-south-street'], [0, 1]);
  assert.deepEqual(at['norn-west-street'], [-1, 0]); assert.deepEqual(at['norn-east-street'], [1, 0]);
  assert.deepEqual(at['norn-inn-street'], [-1, 1]); assert.deepEqual(at['norn-nw'], [-1, -1]); assert.deepEqual(at['norn-ne'], [1, -1]); assert.deepEqual(at['norn-se'], [1, 1]);
  for (const c of L.cells) assert.ok(c.title && !c.title.startsWith('ノルン・'), c.id + ' の短い名前');
  assert.ok(L.links.some(([a, b]) => [a, b].sort().join() === ['norn-inn-street', 'norn-square'].sort().join()), '銀鹿亭前と中央広場はつながっている');
  assert.ok(L.gates.some((g) => g.from === 'norn-west-street' && g.side === 'W'), '西門の外への出口');
});

test('建物の中にいるときは、その建物のある外の区画が分かる', () => {
  assert.equal(outsideOf(d.maps, 'silver-deer-1f'), 'norn-inn-street');
  assert.equal(outsideOf(d.maps, 'norn-square'), 'norn-square');
});
