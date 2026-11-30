// 町の店（2026-11-30 サニー「店でだけにする」→「お店は作ってね、自分で勝手にやっていいんだよそういうのも」）：
// 薬草の店のベルタと話すと、言葉に shop がつく（話し終えたら画面の係が店を開く）。ほかの人には shop がつかない
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { createRecord } from '../src/core/record.js';
import { createField } from '../src/core/field.js';
import { InputState } from '../src/core/input.js';

test('薬草の店のベルタと話すと、言葉に店（shop）がつく', () => {
  const d = loadAll(), record = createRecord(), field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record });
  const input = new InputState({ buffer: d.world.inputBuffer });
  assert.ok(field.dev.warpTo('norn-room-ea-04', 2, 3, 'right'));
  for (let i = 0; i < 200 && field.state.mapId !== 'norn-room-ea-04'; i++) field.update(50, input);
  for (let i = 0; i < 40; i++) field.update(50, input);
  assert.equal(field.state.mapId, 'norn-room-ea-04');
  input.pressAction(); field.update(16, input);
  assert.equal(field.state.message?.event, 'npc:life-keeper-berta');
  assert.equal(/** @type {any} */ (field.state.message).shop?.name, 'ベルタの薬草の店');
  field.closeMessage(); assert.equal(field.state.message, null);
});

test('店（shop）を持つのは、店の人のページだけ（町の人に勝手につけない）', () => {
  const d = loadAll(), shops = [];
  for (const [id, m] of Object.entries(d.maps)) for (const n of [...(m.npcs || []), ...(m.events || [])]) for (const p of n.pages || []) if (p.shop) shops.push(id + ':' + n.id);
  assert.deepEqual(shops.sort(), ['norn-room-ea-03:life-keeper-grete', 'norn-room-ea-04:life-keeper-berta']); /* 雑貨屋は薬草だけ（2026-11-30 シナリオ室の店別表） */
});

test('カウンターごしに話せる：ベルタの前のカウンター（通れないマス）の手前から、上を向いて話しかけられる。何もない床の先の人とは話さない', () => {
  const d = loadAll(), record = createRecord(), field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record });
  const input = new InputState({ buffer: d.world.inputBuffer });
  assert.ok(field.dev.warpTo('norn-room-ea-04', 3, 5, 'up')); for (let i = 0; i < 240; i++) field.update(50, input);
  input.pressAction(); field.update(16, input);
  assert.equal(field.state.message?.event, 'npc:life-keeper-berta', 'カウンター（3,4）ごしに（3,3）のベルタ');
  field.closeMessage();
  assert.ok(field.dev.warpTo('norn-room-ea-04', 3, 6, 'up')); for (let i = 0; i < 240; i++) field.update(50, input);
  input.pressAction(); field.update(16, input);
  assert.equal(field.state.message, null, '二マス先（間に床）では話さない');
});
