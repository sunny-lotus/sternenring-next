// どの地図でも、入ってきた所（ほかの地図からの到着位置・はじめの位置）から、その地図の出口のどれにも歩いて行ける（2026-12-01：20軒52の別室など「実際に通れるか」を、歩く決まりと同じ条件でまとめて確かめる）
// 歩く決まり（src/core/field.js）と同じ：通れるマス・高さの差は1段まで・町の人の立つマスは通らない・出口に乗ったらその先へは歩かない。仕掛けの扉（gates）は、物語で開くので通れるものとして数える
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapQuery, exitTiles } from '../src/core/map.js';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const world = J('data/world.json'), collision = J('data/collision.json');
const maps = Object.fromEntries(world.maps.map((id) => [id, J('data/maps/' + id + '.json')]));

test('どの到着位置からも、その地図の出口すべてへ歩いて行ける', () => {
  const bad = []; let checked = 0;
  for (const m of Object.values(maps)) {
    const q = mapQuery(m, collision);
    const block = new Set((m.npcs || []).filter((n) => Number.isInteger(n.x) && Number.isInteger(n.y)).map((n) => n.x + ',' + n.y));
    /* 座っている人（話せる人）もぶつかる（field.js の seatedAt と同じ決まり。8135 で、民家の別室の座る人のマスで止まるのを見た） */
    for (const n of m.stage?.npcs || []) if (n.pose === 'sit' && n.pages && /^mob/.test(n.sprite || '')) block.add(Math.floor(n.x) + ',' + Math.floor(n.y ?? n.z));
    const starts = m.spawns?.default ? [['はじめの位置', m.spawns.default]] : [];
    for (const o of Object.values(maps)) for (const e of o.exits || []) if (e.to?.map === m.id) starts.push([o.id + ' の ' + e.id, e.to.arrive]);
    for (const [name, s] of starts) {
      const seen = new Set(), st = [[s.x, s.y]];
      while (st.length) {
        const [x, y] = st.pop(), k = x + ',' + y; if (seen.has(k)) continue; seen.add(k);
        if (q.exitAt(x, y) && !(x === s.x && y === s.y)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, nk = nx + ',' + ny;
          if (seen.has(nk) || !q.passable(nx, ny) || block.has(nk)) continue;
          if (Math.abs(q.heightAt(nx, ny) - q.heightAt(x, y)) > 1) continue;
          st.push([nx, ny]);
        }
      }
      for (const e of m.exits || []) { checked++; if (!exitTiles(e).some((t) => seen.has(t.x + ',' + t.y))) bad.push(`${m.id}：${name} から出口 ${e.id} へ行けない`); }
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(checked > 1500, '組み合わせを拾えている（' + checked + '）');
});
