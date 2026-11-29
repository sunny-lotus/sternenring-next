// 店の作業室の調べる文（2026-11-29 tools/add-workroom-examine.cjs、シナリオ室 作業室の調べる文_v01）：16か所とも、入口から歩いて行ける所に立って向くと、その文が出る
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadAll, run } from './helpers.mjs';
import { InputState } from '../src/core/input.js';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';

const d = loadAll();
const dialogue = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
const FACE = { '1,0': 'left', '-1,0': 'right', '0,1': 'up', '0,-1': 'down' }; // 立つ所から見た向き（立つ所＝調べる所＋この差）

test('作業室の調べる所16：歩いて行ける所から向いて調べると、その文が出る。何度調べても同じで、旗は立たない', () => {
  const record = createRecord();
  const field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record });
  const input = new InputState({ buffer: d.world.inputBuffer });
  let n = 0;
  for (const m of Object.values(d.maps)) for (const e of (m.events || []).filter((x) => x.workroom)) {
    const key = e.pages[0].dialogue; assert.ok(dialogue.lines[key], `${e.id} の文 ${key} が無い`);
    // 入口から歩いて行けるマス
    const block = new Set([...(m.npcs || []), ...(m.events || [])].map((p) => p.x + ',' + p.y)), sp = m.spawns.default, seen = new Set(), q = [[sp.x, sp.y]];
    while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || m.collision[y]?.[x] !== '.' || (block.has(k) && !(x === sp.x && y === sp.y))) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    const stand = Object.keys(FACE).map((s) => s.split(',').map(Number)).map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy, dir: FACE[dx + ',' + dy] })).find((s) => seen.has(s.x + ',' + s.y));
    assert.ok(stand, `${m.id} ${e.id}：前に立てる所が無い`);
    const flags = JSON.stringify(record.flags);
    for (let i = 0; i < 2; i++) {
      assert.ok(field.warp(m.id, stand.x, stand.y, stand.dir), `${m.id} ${e.id}：${stand.x},${stand.y} に立てない`);
      input.pressAction(); run(field, input, 20);
      assert.equal(field.state.message?.dialogue, key, `${m.id} ${e.id}：調べても ${key} が出ない`);
      field.closeMessage();
    }
    assert.equal(JSON.stringify(record.flags), flags, `${e.id}：旗が変わった`);
    n++;
  }
  assert.equal(n, 16);
});
