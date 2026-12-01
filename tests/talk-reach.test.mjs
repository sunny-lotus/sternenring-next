// 話せる人・調べる物・踏むと起きる出来事に、入ってきた所から歩いて届く（2026-12-01：別室の座っている人のように、置き方しだいで届かなくなる所を見張る）
// 届き方は src/core/field.js と同じ：話す＝となりのマスから（店のカウンターのような通れないマスを1つはさんでも話せる）、調べる＝となりか、その上に立って、踏む出来事＝そのマスに乗る
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapQuery } from '../src/core/map.js';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const world = J('data/world.json'), collision = J('data/collision.json');
const maps = Object.fromEntries(world.maps.map((id) => [id, J('data/maps/' + id + '.json')]));
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** その地図で歩いて行けるマス（はじめの位置・ほかの地図からの到着位置から。出口に乗ったら先へは歩かない） */
function reachOf(m) {
  const q = mapQuery(m, collision);
  const block = new Set((m.npcs || []).filter((n) => Number.isInteger(n.x) && Number.isInteger(n.y)).map((n) => n.x + ',' + n.y));
  for (const n of m.stage?.npcs || []) if (n.pose === 'sit' && n.pages && /^mob/.test(n.sprite || '')) block.add(Math.floor(n.x) + ',' + Math.floor(n.y ?? n.z));
  const starts = m.spawns?.default ? [m.spawns.default] : [];
  for (const o of Object.values(maps)) for (const e of o.exits || []) if (e.to?.map === m.id) starts.push(e.to.arrive);
  const seen = new Set(), st = starts.map((s) => [s.x, s.y]), from = new Set(starts.map((s) => s.x + ',' + s.y));
  while (st.length) {
    const [x, y] = st.pop(), k = x + ',' + y; if (seen.has(k)) continue; seen.add(k);
    if (q.exitAt(x, y) && !from.has(k)) continue;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy, nk = nx + ',' + ny;
      if (seen.has(nk) || !q.passable(nx, ny) || block.has(nk)) continue;
      if (Math.abs(q.heightAt(nx, ny) - q.heightAt(x, y)) > 1) continue;
      st.push([nx, ny]);
    }
  }
  return { seen, q };
}

test('話せる人・調べる物・踏む出来事に、歩いて届く', () => {
  const bad = []; let checked = 0;
  for (const m of Object.values(maps)) {
    const { seen, q } = reachOf(m), at = (x, y) => seen.has(x + ',' + y);
    const npcTiles = new Set((m.npcs || []).map((n) => n.x + ',' + n.y));
    for (const n of m.npcs || []) {
      if (!n.pages || !Number.isInteger(n.x) || !Number.isInteger(n.y)) continue;
      checked++;
      const ok = N4.some(([dx, dy]) => at(n.x + dx, n.y + dy) || (!q.passable(n.x + dx, n.y + dy) && !npcTiles.has((n.x + dx) + ',' + (n.y + dy)) && at(n.x + 2 * dx, n.y + 2 * dy)));
      if (!ok) bad.push(`${m.id}：話す ${n.id}（${n.x},${n.y}）`);
    }
    for (const e of m.events || []) {
      if (!e.pages || !Number.isInteger(e.x) || !Number.isInteger(e.y)) continue;
      checked++;
      const step = e.trigger === 'step';
      const ok = step ? at(e.x, e.y) || (e.rx != null) : at(e.x, e.y) || N4.some(([dx, dy]) => at(e.x + dx, e.y + dy));
      if (!ok) bad.push(`${m.id}：${step ? '踏む' : '調べる'} ${e.id}（${e.x},${e.y}）`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(checked > 300, '拾えている（' + checked + '）');
});
