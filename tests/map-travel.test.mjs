// 地図からのワープ（2026-11-30 サニー「地図でワープできるように」）：外の区画の着く場所へ移る。物語の一連のあいだ・戦闘中は行けない。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { createRecord } from '../src/core/record.js';
import { createField } from '../src/core/field.js';
import { InputState } from '../src/core/input.js';

const mk = () => { const d = loadAll(), record = createRecord(); return { d, record, field: createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record }) }; };

test('地図で選んだ区画の、着く場所（spawns.default）へ移る。いまいる区画・建物の中・無い地図へは移らない', () => {
  const { d, field } = mk();
  field.dev.warp('norn-inn-street');
  assert.equal(field.canTravel(), true);
  assert.equal(field.travel('norn-inn-street'), false, 'いまいる区画へは移らない');
  assert.equal(field.travel('silver-deer-1f'), false, '建物の中へは移らない');
  assert.equal(field.travel('no-such-map'), false);
  assert.equal(field.travel('norn-square', 'right'), true);
  /* ページをめくる演出：まず「離れる」時間（まだ元の区画）、そのあと移って「着く」時間 */
  assert.equal(field.state.mapId, 'norn-inn-street'); assert.equal(field.state.leaving.kind, 'page'); assert.equal(field.canTravel(), false);
  const input = new InputState({ buffer: d.world.inputBuffer }); for (let i = 0; i < 200 && field.state.mapId !== 'norn-square'; i++) field.update(50, input);
  const a = field.state.actors[0], at = d.maps['norn-square'].spawns.default;
  assert.equal(field.state.mapId, 'norn-square'); assert.equal(a.x, at.x); assert.equal(a.y, at.y);
  assert.equal(field.state.transferLog.at(-1).exit, '(map)'); assert.equal(field.state.arriveKind, 'page'); assert.equal(field.state.arriveDir, 'right');
});

test('物語の一連のあいだ（storyLock）と戦闘中は、地図からワープできない', () => {
  const { record, field } = mk();
  field.dev.warp('norn-inn-street');
  record.flags['story.norn.meal'] = true; /* 物語が始まった（終わりの旗はまだ） */
  assert.equal(field.canTravel(), false); assert.equal(field.travel('norn-square'), false); assert.equal(field.state.mapId, 'norn-inn-street');
  record.flags['story.norn.chase'] = true; /* 託されたら一連は終わる（2026-12-01） */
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

test('中央広場は、わだちの無い扇形の石畳（2026-11-26 サニー。地図を作り直したときに絵の指定が抜けていた。2026-11-30 サニー「広場の床は変えるって話じゃなかった？」）', () => {
  const { d } = mk(), m = d.maps['norn-square'];
  assert.ok(m.stage.paved.some((p) => p.plaza), '広場の印（plaza）がある');
  assert.equal(m.stage.townArt.ground.square, 'tex_cobble_square.webp', '扇形の石畳の絵が指定されている');
});

test('クエストのしるしは、その人・物のマス（x・y）も返す（地図の大きい絵に、羽根ペンの場所を出すため）', () => {
  const { field } = mk(), ms = field.questMarks();
  assert.ok(ms.length > 0, 'しるしが1つ以上ある');
  assert.ok(ms.some((q) => typeof q.x === 'number' && typeof q.y === 'number'), '人・物のしるしにはマスがある');
});
