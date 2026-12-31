// 洞窟のダンジョン（2026-12-31）：本に入って、奥の間まで行って、外へ出られる。どの順で水を動かしても、行き止まりにとじこめられない
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickPage } from '../src/core/record.js';
const world = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url), 'utf8')), M = Object.fromEntries(world.maps.filter((id) => id.startsWith('test-cave')).map((id) => [id, JSON.parse(readFileSync(new URL(`../data/maps/${id}.json`, import.meta.url), 'utf8'))]));
const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]], met = (w, f) => Object.entries(w?.flags || {}).every(([k, v]) => !!f[k] === v), key = (s) => `${s.m}|${s.x},${s.y}|${s.f.join()}`;
/** 1手でなれる様子ぜんぶ（歩く・ハンドルを回す・たたかって勝つ・本に入る） */
function next(s) {
  const m = M[s.m], f = Object.fromEntries(s.f.map((k) => [k, true])), out = [], h = (x, y) => +(m.heights?.[y][x] ?? 0);
  for (const [dx, dy] of DIRS) { const x = s.x + dx, y = s.y + dy, c = m.collision[y]?.[x]; if (!c) continue;
    const ev = m.events.find((e) => e.x === x && e.y === y); if (ev) { const pg = pickPage({ flags: f }, ev.pages), g = { ...f, ...(pg.set?.flags || {}) }; out.push({ ...s, f: Object.keys(g).filter((k) => g[k]).sort() }); }
    if (c === '#' || (m.gates || []).some((g) => !met(g.open, f) && x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h)) continue;
    const foe = (m.encounters || []).find((e) => !met(e.goneWhen, f) && x >= e.x && x < e.x + (e.w || 1) && y === e.y); if (foe) { out.push({ ...s, f: [...s.f, ...Object.keys(foe.win)].sort() }); continue; }
    if (Math.abs(h(x, y) - h(s.x, s.y)) > 1) continue;
    const ex = m.exits.find((e) => e.x === x && e.y === y); if (!ex) { out.push({ ...s, x, y }); continue; }
    const id = ex.confirm ? pickPage({ flags: f }, ex.confirm).as || ex.id : ex.id, t = m.exits.find((e) => e.id === id).to; out.push({ m: t.map, x: t.arrive.x, y: t.arrive.y, f: s.f }); }
  return out;
}
test('洞窟：本に入り、水を動かして奥の間まで行き、外へ出られる。とじこめられる所が無い', () => {
  const st = M['test-cave-front'].spawns.default, a = { m: 'test-cave-front', x: st.x, y: st.y, f: [] }, seen = new Map([[key(a), a]]), back = new Map(), q = [a];
  for (let i = 0; i < q.length; i++) for (const n of next(q[i])) { const k = key(n); if (!back.has(k)) back.set(k, []); back.get(k).push(key(q[i])); if (!seen.has(k)) { seen.set(k, n); q.push(n); } }
  assert.deepEqual([...new Set(q.map((s) => s.m))].sort(), Object.keys(M).sort(), '行けない部屋がある');
  const goal = q.filter((s) => s.m === 'test-cave-front' && s.f.includes('test.cave.won')).map(key); assert.ok(goal.length, '勝って外へ出られない');
  assert.ok(q.some((s) => s.f.includes('test.cave.chest')), '宝に手がとどかない');
  const ok = new Set(goal), w = [...goal]; for (let i = 0; i < w.length; i++) for (const p of back.get(w[i]) || []) if (!ok.has(p)) { ok.add(p); w.push(p); }
  assert.deepEqual(q.map(key).filter((k) => !ok.has(k)).slice(0, 5), [], 'そこから先へ進めない様子がある');
  for (const s of q) { const m = M[s.m], f = Object.fromEntries(s.f.map((k) => [k, true])); assert.ok(!(m.gates || []).some((g) => !met(g.open, f) && s.x >= g.x && s.x < g.x + g.w && s.y >= g.y && s.y < g.y + g.h), '水の中に立つ：' + key(s)); }
});
