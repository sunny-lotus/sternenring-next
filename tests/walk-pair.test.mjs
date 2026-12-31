// 二人づれの町の人（2026-12-31 改善案A18）
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';

test('二人づれ：いつも同じ離れ方でならび、立ち止まると向かいあう。どちらも歩ける所にいる', () => {
  const d = loadAll(), idle = { next: () => null, clearQueue() {}, takeAction: () => false, run: false };
  const pairs = Object.values(d.maps).flatMap((m) => (m.walkers || []).filter((w) => w.beside).map((w) => ({ m, w })));
  assert.ok(pairs.length >= 3);
  for (const { m, w } of pairs) {
    const e = m.events?.[0] || { x: 1, y: 1 }, field = createField({ maps: d.maps, collision: d.collision, world: { ...d.world, start: { map: m.id, x: m.spawn?.x ?? e.x, y: m.spawn?.y ?? e.y, dir: 'down' } }, party: d.ledger.party, record: createRecord() });
    let chats = 0;
    for (let i = 0; i < 1200; i++) {
      field.update(50, idle); const v = field.view().actors.concat(field.view().npcs || []), a = v.find((n) => n.id === 'walk:' + w.beside), b = v.find((n) => n.id === 'walk:' + w.id);
      if (!a || !b) continue;
      assert.ok(Math.abs(b.x - a.x - w.gap[0]) < 1e-6 && Math.abs(b.y - a.y - w.gap[1]) < 1e-6);
      if (a.still) { chats++; assert.deepEqual([a.dir, b.dir], w.gap[0] > 0 ? ['right', 'left'] : ['left', 'right']); } else assert.equal(a.dir, b.dir);
      assert.equal(m.legend[m.collision[Math.round(b.y)][Math.round(b.x)]], 'floor', `${m.id} ${b.x},${b.y}`);
    }
    assert.ok(chats > 0, m.id + '：見つからない・立ち止まらない');
  }
});
