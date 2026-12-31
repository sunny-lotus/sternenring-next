// 話せる人・調べる物・踏むと起きる出来事に、入ってきた所から歩いて届く（2026-12-01：別室の座っている人のように、置き方しだいで届かなくなる所を見張る）
// 届き方は src/core/field.js と同じ：話す＝となりのマスから（店のカウンターのような通れないマスを1つはさんでも話せる）、調べる＝となりか、その上に立って、踏む出来事＝そのマスに乗る
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapQuery, guestTiles } from '../src/core/map.js';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const world = J('data/world.json'), collision = J('data/collision.json');
const maps = Object.fromEntries(world.maps.map((id) => [id, J('data/maps/' + id + '.json')]));
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** その地図で歩いて行けるマス（はじめの位置・ほかの地図からの到着位置から。出口に乗ったら先へは歩かない） */
function reachOf(m) {
  const q = mapQuery(m, collision);
  const block = new Set((m.npcs || []).filter((n) => Number.isInteger(n.x) && Number.isInteger(n.y)).map((n) => n.x + ',' + n.y));
  for (const n of m.stage?.npcs || []) for (const [x, y] of guestTiles(n)) block.add(x + ',' + y);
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

test('見えている敵（encounters）に、歩いてぶつかりに行ける', () => {
  const bad = []; let n = 0;
  for (const m of Object.values(maps)) {
    const { seen } = reachOf(m);
    for (const e of m.encounters || []) { n++; if (!N4.some(([dx, dy]) => seen.has((e.x + dx) + ',' + (e.y + dy)))) bad.push(`${m.id}：敵 ${e.id}（${e.x},${e.y}）`); }
  }
  assert.deepEqual(bad, []);
  assert.ok(n >= 1, '敵を拾えている（' + n + '）');
});

test('歩く町の人（walkers）の道は、みな通れるマスの上（まっすぐ進む区間ごと）', () => {
  const bad = []; let n = 0;
  for (const m of Object.values(maps)) {
    const q = mapQuery(m, collision);
    for (const w of (m.walkers || []).filter((x) => !x.beside)) {
      const path = w.path || []; n++;
      for (let i = 0; i + 1 < path.length; i++) {
        const [x0, y0] = path[i], [x1, y1] = path[i + 1], sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
        for (let x = x0, y = y0; ; x += sx, y += sy) {
          if (!q.passable(Math.round(x), Math.round(y))) { bad.push(`${m.id}：${w.id} の道（${Math.round(x)},${Math.round(y)}）`); break; }
          if (x === x1 && y === y1) break;
          if ((sx && sy) || (!sx && !sy)) break; /* ななめ・同じ点は、端だけ見る */
        }
      }
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(n >= 20, '歩く人を拾えている（' + n + '）');
});

test('歩く町の人の道は、立っている町の人・座っている人のマスを通らない', () => {
  const bad = [];
  for (const m of Object.values(maps)) {
    const occ = new Map();
    for (const n of m.npcs || []) if (Number.isInteger(n.x) && Number.isInteger(n.y)) occ.set(n.x + ',' + n.y, n.id);
    for (const n of m.stage?.npcs || []) for (const [x, y] of guestTiles(n)) occ.set(x + ',' + y, 'seat:' + (n.sprite || ''));
    for (const w of (m.walkers || []).filter((x) => !x.beside)) {
      const p = w.path || [];
      for (let i = 0; i + 1 < p.length; i++) {
        const [x0, y0] = p[i], [x1, y1] = p[i + 1], sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
        for (let x = x0, y = y0; ; x += sx, y += sy) {
          if (occ.has(x + ',' + y)) bad.push(`${m.id}：${w.id} が ${occ.get(x + ',' + y)}（${x},${y}）を通る`);
          if ((x === x1 && y === y1) || (sx && sy) || (!sx && !sy)) break;
        }
      }
    }
  }
  assert.deepEqual(bad, []);
});
