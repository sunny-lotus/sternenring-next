// 家族ごとの住まい（2026-11-29 tools/add-family-rooms.cjs）と、店・銀鹿亭の別室：どの扉にも入口から歩いて行け、入って、また同じ扉の前に戻れる
import { HOME_ART_SIZE } from '../src/render/wall-art.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, run } from './helpers.mjs';
import { createField } from '../src/core/field.js';
import { InputState } from '../src/core/input.js';
import { createRecord } from '../src/core/record.js';

const d = loadAll();
const STEP = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }; // 扉から部屋の中への1歩
const floorAt = (m, x, y) => m.collision[y]?.[x] === '.';
function reachFrom(m, sx, sy) { // 町の人・出来事の立つマスは通らない（その前で話す・調べる）
  const block = new Set([...(m.npcs || []), ...(m.events || [])].map((n) => n.x + ',' + n.y)), seen = new Set(), q = [[sx, sy]];
  while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || !floorAt(m, x, y) || (block.has(k) && !(x === sx && y === sy))) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  return seen;
}

test('別室の扉（fam-・店の作業室・銀鹿亭の台所）：入口から歩いて扉の前まで行け、入って戻ると同じ扉の前に着く', () => {
  let n = 0;
  for (const m of Object.values(d.maps)) {
    if (m.kind !== 'interior') continue;
    const sub = (m.exits || []).filter((e) => /^fam-|^(sort|store|forge|cut|bake|kitchen|kitchen-door)$/.test(e.id) && e.effect === 'nook-in');
    if (!sub.length) continue;
    const sp = m.spawns.default, reach = reachFrom(m, sp.x, sp.y);
    for (const e of sub) {
      const ix = e.x + STEP[e.dir][0], iy = e.y + STEP[e.dir][1];
      assert.ok(reach.has(ix + ',' + iy), `${m.id} の ${e.id}：扉の前 (${ix},${iy}) に入口から行けない`);
      const to = d.maps[e.to.map]; assert.ok(to, `${m.id} の ${e.id}：行き先 ${e.to.map} が無い`);
      const back = to.exits.find((x) => x.id === e.to.exit); assert.ok(back, `${e.to.map} に ${e.to.exit} が無い`);
      assert.equal(back.to.map, m.id, `${e.to.map} の戻り先`); assert.equal(back.to.exit, e.id, `${e.to.map} の戻る扉`);
      assert.deepEqual([back.to.arrive.x, back.to.arrive.y], [ix, iy], `${e.to.map} から戻ると ${m.id} の ${e.id} の前に着く`);
      assert.ok(floorAt(to, e.to.arrive.x, e.to.arrive.y), `${e.to.map} の着く所が床`);
      n++;
    }
  }
  assert.ok(n >= 52 + 5, `別室の扉の数 ${n}`); // 家族の部屋52と、店の作業室・銀鹿亭の台所
});

test('家族の部屋：寝室のある家の共用室に寝台が残っていない', () => {
  const homes = Object.values(d.maps).filter((m) => (m.exits || []).some((e) => /^fam-/.test(e.id)) && m.famBedEvents);
  assert.ok(homes.length > 0);
  for (const m of homes) for (const L of m.stage.layers) assert.ok(!L.items.some((it) => /^placeholder:(bed|furn-shared_bed)$/.test(it.asset)), `${m.id} の共用室に寝台`);
});

// 入る向きを押したままでも、すぐ外へ戻されない（2026-11-29 ChatGPT キュー案2「住居の出入りで迷わない戻り方」）：
// 着く所は通った扉のとなりのマスで、向きは入った向きのまま（＝扉に背を向ける）。押しつづけても部屋の奥へ歩くだけ。戻ると元の扉の前に、扉に背を向けて立つ
test('別室の出入り：着いた所は通った扉のとなりで、扉に背を向けている（押しっぱなしでも行ったり来たりしない）', () => {
  const FWD = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  let n = 0;
  for (const m of Object.values(d.maps)) {
    if (m.kind !== 'interior') continue;
    for (const e of (m.exits || []).filter((x) => /^fam-|^(sort|store|forge|cut|bake|kitchen|kitchen-door)$/.test(x.id) && x.effect === 'nook-in')) {
      const to = d.maps[e.to.map], back = to.exits.find((x) => x.id === e.to.exit);
      for (const [via, a, door] of [[e, e.to.arrive, back], [back, back.to.arrive, e]]) {
        assert.equal(Math.abs(door.x - a.x) + Math.abs(door.y - a.y), 1, `${via.id}→ 着く所が扉のとなりでない`);
        const f = FWD[a.dir]; assert.ok(!(a.x + f[0] === door.x && a.y + f[1] === door.y), `${via.id}→ 着いたとき扉の方を向いている`);
      }
      n++;
    }
  }
  assert.ok(n >= 52, `別室の扉 ${n}`);
});

// 店・客室・塔も同じ（2026-12-11 779-536）：立つ場所だけずらして扉が元のまま、という食いちがいを防ぐ
test('室内へ入ったとき：戻る扉とまっすぐ同じ列に立つ（店・客室・塔もふくむ）', () => {
  let n = 0; const bad = [];
  for (const m of Object.values(d.maps)) for (const e of m.exits || []) {
    const to = d.maps[e.to?.map], a = e.to?.arrive; if (!a || to?.kind !== 'interior') continue;
    const back = to.exits.filter((x) => x.to?.map === m.id); if (!back.length) continue;
    n++; // 扉とまっすぐ同じ列（幅のある扉はその中）で、2歩以内。横にずれていると、下へ歩いても壁に当たる
    const ok = back.some((x) => { const w = (x.span || 1) - 1, up = x.dir === 'up' || x.dir === 'down', side = up ? a.x - x.x : a.y - x.y, far = up ? a.y - x.y : a.x - x.x; return side >= 0 && side <= w && Math.abs(far) <= 2; });
    if (!ok) bad.push(`${m.id}→${to.id}`);
  }
  assert.ok(n > 100, `室内への扉 ${n}`); assert.deepEqual(bad, []);
});

test('町の人の寝室は、奥の壁に壁かけ・絵・薬草のどれかがある', () => {
  const bare = [];
  for (const map of Object.values(d.maps).filter((m) => /^norn-.*fam\d$/.test(m.id))) {
    const items = map.stage.layers.flatMap((l) => l.items.map((i) => i.asset));
    if (!items.some((a) => /furn-(shared|child)_bed$/.test(a))) continue;
    const art = map.stage.wallArt ?? [];
    if (!art.length && !items.some((a) => a.endsWith('furn-shared_herbs'))) bare.push(map.id);
    for (const q of art) assert.ok(['cloth', 'drawings', ...Object.keys(HOME_ART_SIZE)].includes(q.kind) && q.x > 1 && q.x < map.width, `${map.id} の壁かけの置き方`);
  }
  assert.deepEqual(bare, []);
});

test('部屋の「調べる」は、となりの床に立って向ける所にあり、町の人のいるマスとかさならない', () => {
  let n = 0;
  for (const map of Object.values(d.maps).filter((m) => /^norn-(room|house)/.test(m.id))) {
    const open = (/** @type {number} */ x, /** @type {number} */ y) => map.collision[y]?.[x] === '.';
    for (const e of (map.events ?? []).filter((v) => v.id.startsWith('look-'))) {
      n++;
      for (const [x, y] of [[e.x, e.y], ...(e.also ?? [])]) assert.ok([[0, 1], [1, 0], [-1, 0], [0, -1]].some(([a, b]) => open(x + a, y + b)), `${e.id} の前に立てない`);
      assert.ok(!(map.npcs ?? []).some((p) => p.x === e.x && p.y === e.y), `${e.id} が人とかさなる`);
    }
  }
  assert.ok(n > 100);
});

test('同じ家具は、どれのどこを調べても同じ文が出る（倉庫の木箱）', () => {
  const ev = d.maps['norn-room-ne-03'].events.find((/** @type {any} */ e) => e.id.endsWith('-crates'));
  for (const [x, y] of [[ev.x, ev.y], ...ev.also]) {
    if (!floorAt(d.maps['norn-room-ne-03'], x, y + 1)) continue;
    const f = createField({ maps: d.maps, collision: d.collision, world: { ...d.world, start: { map: 'norn-room-ne-03', spawn: 'default' } }, party: d.ledger.party, record: createRecord() });
    const i = new InputState({ buffer: d.world.inputBuffer });
    f.warp('norn-room-ne-03', x, y + 1, 'up');
    assert.equal(f.view().facing, 'look', `${x},${y}`);
    i.pressAction(); run(f, i, 20);
    assert.equal(f.view().message?.dialogue, 'life.st-crates2', `${x},${y}`);
  }
});
