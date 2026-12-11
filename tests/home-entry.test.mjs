import test from 'node:test'; import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ENTRY_SIZE } from '../src/render/entry-art.js';
// 入口のマットが外へ出る扉の前にあり、小物が歩くマスにも壁にもかからないか（2026-12-11 779-574）
test('家の入口のマットは外への扉の前、小物は通り道の外にある', () => {
  const dir = new URL('../data/maps/', import.meta.url), bad = []; let n = 0;
  for (const f of readdirSync(dir).filter((q) => q.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(new URL(f, dir), 'utf8')), e = m.stage?.entry; if (!e) continue; n++;
    if (!m.exits.some((q) => q.x === e.x && q.y === m.height - 1)) bad.push(m.id + '：扉がちがう');
    for (const [k, dx, dz] of e.things) { const x = e.x + 0.5 + dx, w = ENTRY_SIZE[k][0] / 2; if (x - w < 1 || x + w > m.width - 1 || dz < -1 || dz > 0 || Math.abs(dx) - w < 0.8) bad.push(`${m.id}：${k}`); }
  }
  assert.ok(n >= 21); assert.deepEqual(bad, []);
});
