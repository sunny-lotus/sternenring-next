// 自動イベント（2026-12-06 サニー「プレイヤー操作ではなく、勝手にちびキャラが進んでいく」）：会話の行の act の walk で、言葉が出ているあいだも主人公が歩き、仲間がついてくる
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, readJson } from './helpers.mjs';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';

const idle = { next: () => null, clearQueue() {}, takeAction: () => false, run: false };

test('walk：会話が出ていても、書いた向きに歩き、最後の =向き でみんなそちらを向く。勝手に歩くあいだは見えている敵とも戦わない', () => {
  const d = loadAll(), record = createRecord();
  const field = createField({ maps: d.maps, collision: d.collision, world: { ...d.world, start: { map: 'erde-mori-2', x: 8, y: 5, dir: 'up' } }, party: d.ledger.party, record });
  for (let i = 0; i < 200; i++) field.update(16, idle); /* 着いた所で落ち着かせる */
  const s = { x: field.state.actors[0].x, y: field.state.actors[0].y };
  field.state.message = { event: 'test', dialogue: 'story.erde.4', notes: [] };
  field.sceneAct([{ walk: ['right:2', '=up'] }]);
  for (let i = 0; i < 200; i++) field.update(16, idle);
  const [p, f] = field.state.actors;
  assert.deepEqual([p.x, p.y], [s.x + 2, s.y], '言葉が出たまま右へ2歩');
  assert.equal(p.dir, 'up'); assert.equal(f.dir, 'up', '仲間も上を向く');
  assert.ok(Math.abs(f.x - p.x) + Math.abs(f.y - p.y) <= 2, '仲間がついてくる');
  assert.equal(field.state.autoWalk.length, 0);
  field.dev.warpTo('erde-mori-2', 10, 4, 'right'); for (let i = 0; i < 200; i++) field.update(16, idle);
  field.state.message = { event: 'test', dialogue: 'story.erde.4', notes: [] };
  field.sceneAct([{ walk: ['right:2'] }]); for (let i = 0; i < 400; i++) field.update(16, idle);
  assert.equal(field.state.battle, null, '通せんぼの魔獣（x12 y4）のマスへ向かっても、勝手に歩くあいだは戦いにならない');
});

test('台本の自動会話（足跡の小道・深い森の入口）には歩く行がある', () => {
  const L = readJson('data/dialogue.json').lines;
  for (const k of ['story.erde.2', 'story.erde.4']) assert.ok(L[k].lines.some((l) => l?.act?.some((a) => a.walk)), k);
});
