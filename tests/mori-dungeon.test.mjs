// 1章の森のダンジョン（2026-12-31）：どの部屋へも行け、戦いに勝てば奥の空き地へ着き、いつでも外へ出られる。灯りをつけなくても、寄り道しなくても進める
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8')), M = Object.fromEntries(J('data/world.json').maps.filter((id) => id.startsWith('erde-mori')).map((id) => [id, J(`data/maps/${id}.json`)]));
/** 主人公だけで歩ける所。foes：道をふさぐ敵を残すか */
function walk(foes) {
  const seen = new Set(), q = [['erde-mori-1', 4, 6]], out = new Set(); while (q.length) { const [id, x, y] = q.pop(), k = [id, x, y].join(); if (seen.has(k)) continue; seen.add(k); const m = M[id], h = (a, b) => +m.heights[b][a];
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const a = x + dx, b = y + dy, c = m.collision[b]?.[a]; if (!c || c === '#' || Math.abs(h(a, b) - h(x, y)) > 1 || foes && (m.encounters || []).some((e) => e.x === a && e.y === b)) continue; const e = m.exits.find((o) => o.x === a && o.y === b); if (!e) q.push([id, a, b]); else if (M[e.to.map]) q.push([e.to.map, e.to.arrive.x, e.to.arrive.y]); else out.add(e.to.map); } }
  return { seen, out, rooms: new Set([...seen].map((k) => k.split(',')[0])) };
}
test('森のダンジョン：どの部屋へも歩いて行け、外の頁へもどれる。道をふさぐ魔獣に勝つまで、沢より先へは行けない', () => {
  const all = walk(false); assert.deepEqual([...all.rooms].sort(), Object.keys(M).sort()); assert.ok(all.out.has('erde-c3'));
  const shut = walk(true); assert.ok(!shut.rooms.has('erde-mori-3') && shut.rooms.has('erde-mori-n1'), '寄り道を通っても、魔獣のいる道は飛ばせない');
  for (const [id, m] of Object.entries(M)) for (const e of m.events.filter((v) => v.trigger === 'examine')) assert.ok([[e.x, e.y], ...(e.also || [])].some(([a, b]) => [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => all.seen.has([id, a + dx, b + dy].join()))), `${id} ${e.id} に手がとどかない`);
});
test('ダンジョンの本：入口の出入口・部屋・つながりが、地図とあっている', () => {
  const B = J('data/dungeon-books.json'), W = J('data/world.json').maps; for (const [id, b] of Object.entries(B)) { const ids = b.rooms.map((r) => r.id); for (const r of ids) assert.ok(W.includes(r), r); for (const [a, c] of b.links) assert.ok(J(`data/maps/${a}.json`).exits.some((e) => e.to.map === c), `${id} ${a}-${c}`); }
  for (const id of W) for (const e of J(`data/maps/${id}.json`).exits || []) for (const p of e.confirm || []) if (p.book) { assert.ok(B[p.book], p.book); for (const w of p.ways || []) assert.ok(J(`data/maps/${id}.json`).exits.some((x) => x.id === w.id), w.id); }
});
