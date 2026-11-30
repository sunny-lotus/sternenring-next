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
  assert.deepEqual(shops, ['norn-room-ea-04:life-keeper-berta']);
});
