// 地図からのワープ（2026-11-30 サニー「地図でワープできるように」）：外の区画の着く場所へ移る。物語の一連のあいだ・戦闘中は行けない。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { createRecord } from '../src/core/record.js';
import { createField } from '../src/core/field.js';

const mk = () => { const d = loadAll(), record = createRecord(); return { d, record, field: createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record }) }; };

test('地図で選んだ区画の、着く場所（spawns.default）へ移る。いまいる区画・建物の中・無い地図へは移らない', () => {
  const { d, field } = mk();
  field.dev.warp('norn-inn-street');
  assert.equal(field.canTravel(), true);
  assert.equal(field.travel('norn-inn-street'), false, 'いまいる区画へは移らない');
  assert.equal(field.travel('silver-deer-1f'), false, '建物の中へは移らない');
  assert.equal(field.travel('no-such-map'), false);
  assert.equal(field.travel('norn-square'), true);
  const a = field.state.actors[0], at = d.maps['norn-square'].spawns.default;
  assert.equal(field.state.mapId, 'norn-square'); assert.equal(a.x, at.x); assert.equal(a.y, at.y);
  assert.equal(field.state.transferLog.at(-1).from, '(map)');
});

test('物語の一連のあいだ（storyLock）と戦闘中は、地図からワープできない', () => {
  const { record, field } = mk();
  field.dev.warp('norn-inn-street');
  record.flags['story.norn.meal'] = true; /* 物語が始まった（終わりの旗はまだ） */
  assert.equal(field.canTravel(), false); assert.equal(field.travel('norn-square'), false); assert.equal(field.state.mapId, 'norn-inn-street');
  record.flags['story.norn.ended'] = true;
  assert.equal(field.canTravel(), true);
  field.dev.fight('test'); assert.equal(field.canTravel(), false);
});

test('行ったことのある区画の記録：外の区画に入ると旗が立つ。建物の中なら、その建物がある外の区画に立つ。2回目は何もしない', async () => {
  const { markVisited, hasVisited } = await import('../src/core/town-map.js');
  const { d } = mk(), flags = {};
  assert.equal(hasVisited(flags, 'norn-inn-street'), false);
  assert.equal(markVisited(flags, d.maps, 'silver-deer-1f'), true); /* 銀鹿亭の中 → 銀鹿亭前 */
  assert.equal(hasVisited(flags, 'norn-inn-street'), true);
  assert.equal(markVisited(flags, d.maps, 'norn-inn-street'), false);
  assert.equal(hasVisited(flags, 'norn-square'), false);
  assert.equal(markVisited(flags, d.maps, 'norn-square'), true); assert.equal(hasVisited(flags, 'norn-square'), true);
});
