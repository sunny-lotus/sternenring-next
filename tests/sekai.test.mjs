// 世界の地図と節（2026-12-31 サニー「ワールドマップを採用していきたい」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { crossing, landing, sectionOf, visitedSections } from '../src/core/sekai.js';
import { mapQuery } from '../src/core/map.js';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const C = J('data/collision.json'); const S = J('data/sekai.json'), W = J('data/world.json').maps, M = Object.fromEntries(W.map((id) => [id, J(`data/maps/${id}.json`)]));

test('節は4つ。外のページは、どれか1つの節にだけ入っている', () => {
  assert.deepEqual(S.sections.map((s) => s.name), ['ノルン', '王道', 'エルデ森林', '草原']); assert.equal(S.sections[0].maps.length, 9);
  const all = S.sections.flatMap((s) => s.maps); assert.equal(new Set(all).size, all.length); for (const m of all) assert.ok(M[m], m);
  for (const s of S.sections) assert.ok(S.cells[s.cell]?.kind, s.cell);
});

test('節の外へつながる出口は、どれも節から節へ。どの行き先をえらんでも、歩ける所に着く', () => {
  let n = 0;
  for (const s of S.sections) for (const id of s.maps) for (const e of M[id].exits || []) {
    const to = M[e.to.map]; if (to.kind !== 'interior' && !to.stage?.painted?.only) assert.ok(sectionOf(S, e.to.map), `${id} → ${e.to.map} はどの節にもない`);
    const c = crossing(S, id, e); if (!c) continue; n++;
    for (const way of S.sections) { const l = landing(e, id, c[0], c[1], way), a = l.to.arrive, q = mapQuery(M[l.to.map], C);
      assert.equal(sectionOf(S, l.to.map)?.id, way.id); assert.ok(q.passable(a.x, a.y), `${id}/${e.id} → ${way.id} ${l.to.map} ${a.x},${a.y}`); assert.ok(!q.exitAt(a.x, a.y), 'すぐまた出てしまわない'); }
  }
  assert.ok(n >= 14, String(n));
});

test('行ったことのある節は、その節の1ページでも歩いていれば', () => {
  assert.deepEqual(visitedSections(S, { 'visited.erde-deep': true }).map((s) => s.id), ['erde']); assert.deepEqual(visitedSections(S, {}), []);
});

test('まだ決まっていない（仮）の名は、地図に出さない', () => { for (const c of Object.values(S.cells)) assert.ok(!/仮/.test(c.name || '')); assert.ok(existsSync(new URL('../assets/sekai/pawn.webp', import.meta.url))); });
