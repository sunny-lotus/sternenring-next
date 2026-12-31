// マップ・台帳の検証と、壊したマップを確実に見つけるか（逆テスト）
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMap, validateLinks, validateLedger } from '../src/core/map.js';
import { loadAll, clone } from './helpers.mjs';

const d = loadAll();
const ctx = { collision: d.collision, ledger: d.ledger, regions: d.regions };
const allErrors = (maps = d.maps, ledger = d.ledger) => [
  ...validateLedger(ledger),
  ...Object.values(maps).flatMap((m) => validateMap(m, { ...ctx, ledger })),
  ...validateLinks(maps, d.collision),
];

test('本物のデータはすべて合格', () => {
  assert.deepEqual(allErrors(), []);
});

/** 1か所だけ壊して、狙いの文が出ることを確かめる */
function broken(name, mutate, expect) {
  test(`逆テスト：${name}`, () => {
    const maps = clone(d.maps), ledger = clone(d.ledger);
    mutate(maps, ledger);
    const errs = allErrors(maps, ledger);
    assert.ok(errs.some((e) => expect.test(e)), `期待した失敗が無い: ${expect}\n${errs.join('\n')}`);
  });
}

broken('行の長さが width と違う', (m) => { m['norn-plaza'].collision[3] = m['norn-plaza'].collision[3].slice(1); }, /行の長さ=width/);
broken('height と行数が違う', (m) => { m['silver-deer-1f'].height += 1; }, /行数=height/);
broken('凡例に無い文字', (m) => { const r = m['norn-plaza'].collision; r[10] = '#' + '?' + r[10].slice(2); }, /凡例に無い文字/);
broken('凡例の種類が衝突表に無い', (m) => { m['norn-plaza'].legend['#'] = 'lava'; }, /衝突表に無い/);
broken('到着位置が壁', (m) => { m['norn-inn-street'].exits[0].to.arrive = { x: 0, y: 0, dir: 'up' }; }, /到着位置.*通れない/);
broken('到着位置が相手の出入口の上（往復ループ）', (m) => { m['norn-inn-street'].exits[0].to.arrive = { x: 13, y: 15, dir: 'up' }; }, /出入口の上/);
broken('到着位置がマップの外', (m) => { m['silver-deer-1f'].exits[0].to.arrive = { x: 999, y: 12, dir: 'down' }; }, /到着位置.*通れない/);
broken('到着位置が家具（机）の上', (m) => { m['norn-inn-street'].exits[0].to.arrive = { x: 7, y: 8, dir: 'up' }; }, /到着位置.*通れない/);
broken('双方向でない', (m) => { m['silver-deer-1f'].exits[0].to.exit = 'nowhere'; }, /双方向でない/);
broken('行き先のマップが無い', (m) => { m['norn-inn-street'].exits[0].to.map = 'unknown-map'; }, /行き先.*無い/);
broken('出入口が扉の上に無い', (m) => { m['norn-inn-street'].exits[0].x = 12; m['norn-inn-street'].exits[0].y = 11; }, /扉\(door\)の上に無い/);
broken('扉のマスに出入口が無い', (m) => { m['norn-plaza'].exits = []; }, /exit が無い/);
broken('to.exit の欠落', (m) => { delete m['norn-inn-street'].exits[0].to.exit; }, /to \(map\/exit\/arrive\) が欠けている/);
broken('出現位置が壁', (m) => { m['norn-plaza'].spawns.default = { x: 0, y: 0, dir: 'up' }; }, /spawn default が通れない/);
broken('舞台の板がマップ外', (m) => { m['norn-plaza'].stage.layers[1].items[0].x = 300; }, /がマップ外/);
broken('台帳に無い素材ID', (m) => { m['norn-plaza'].stage.layers[1].items[0].asset = 'art.unknown'; }, /台帳に無い/);
broken('素材の領域名が無い', (m) => { m['silver-deer-1f'].stage.layers[2].items.find((i) => i.region).region = 'no-such-region'; }, /領域が無い/);
broken('最後のページに条件', (m) => { m['silver-deer-1f'].events[0].pages.at(-1).when = { flags: { x: true } }; }, /最後のページ/);
broken('format 違い', (m) => { m['norn-plaza'].format = 'other'; }, /format/);
broken('キャラ絵の noFlip 欠落', (_m, l) => { delete l.assets.find((a) => a.id === 'chara.nacht.walk').noFlip; }, /noFlip/);
broken('キャラ絵の noFlip=false', (_m, l) => { l.assets.find((a) => a.id === 'chara.volt.walk').noFlip = false; }, /noFlip/);
broken('向きの行の並びが違う（左右入れ替え）', (_m, l) => { l.assets.find((a) => a.id === 'chara.volt.walk').directions = ['down', 'right', 'left', 'up']; }, /向きの並び/);
broken('台帳の path が上の階層を指す', (_m, l) => { l.assets[0].path = 'assets/../../STERNENRING_RPG_CORE/x.png'; }, /path が不正/);
broken('隠し通路の範囲がマップ外', (m) => { m['norn-inn-street'].stage.hiddenPaths = [{ x: 40, y: 1, w: 9, h: 2 }]; }, /hiddenPaths.*マップ外/);
broken('光の玉の数が多すぎる', (m) => { m['test-forest'].stage.orbs.count = 99; }, /stage.orbs の値が不正/);
broken('床の種類が不正', (m) => { m['test-forest'].stage.floor = 'lava'; }, /stage.floor/);
broken('石畳の範囲がマップ外', (m) => { m['norn-inn-street'].stage.paved = [{ x: 40, y: 5, w: 9, h: 2 }]; }, /stage.paved.*マップ外/);
broken('見えている敵が壁の上', (m) => { m['test-forest'].encounters[0].y = 0; }, /encounters .* は通れる床のマスに置く/);
broken('見えている敵の id が重なる', (m) => { m['test-forest'].encounters.push({ ...m['test-forest'].encounters[0] }); }, /encounters の id .*重なっている/);
broken('街道がマップ外', (m) => { m['test-forest'].roads.push({ x: 60, y: 0, w: 9, h: 1 }); }, /roads .* がマップ外/);
broken('ランダムの戦闘に敵の組が無い', (m) => { m['test-forest'].randomEncounters.battles = []; }, /randomEncounters は/);
broken('出入口の span が大きすぎる', (m) => { m['norn-plaza'].exits[0].span = 12; }, /span は1〜9/);

test('森の小道（正しい道）の上は街道：ランダムの戦闘にならない（2026-11-25 サニー「街道ではランダムにならないは引き継がれているのかな」）', () => {
  const m = d.maps['test-forest'], on = (x, y) => (m.roads || []).some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  for (const p of m.stage.paths) for (let i = 1; i < p.pts.length; i++) {
    const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
    for (let k = 0; k <= n; k++) { const x = Math.floor(ax + (bx - ax) * k / n), y = Math.floor(ay + (by - ay) * k / n); if (m.collision[y]?.[x] === '.') assert.ok(on(x, y), `(${x},${y}) が街道でない`); }
  }
  assert.ok(m.randomEncounters, '森にはランダムの戦闘がある（街道の外だけ）');
});

test('隣のマップへの出入口の前に、町の人も歩く人もいない（4マス以内に立たない。2026-11-25 サニー「隣のマップに行く場所の前にモブが立っているのどけて」）', () => {
  for (const m of Object.values(d.maps)) for (const e of (m.exits || []).filter((x) => x.effect === 'page' || x.effect === 'dive')) {
    const cells = [...Array(e.span || 1)].map((_, k) => (e.dir === 'left' || e.dir === 'right' ? [e.x, e.y + k] : [e.x + k, e.y]));
    const near = (x, y) => cells.some(([cx, cy]) => Math.abs(cx - x) + Math.abs(cy - y) <= 4);
    for (const n of m.npcs || []) assert.ok(!near(n.x, n.y), `${m.id} ${n.id} が出入口 ${e.id} の前`);
    for (const w of m.walkers || []) for (const p of w.path || []) assert.ok(!near(p[0], p[1]), `${m.id} 歩く人 ${w.id} が出入口 ${e.id} の前`);
  }
});

test('ノルンの新しい骨格と森・村・魔女の家（2026-11-25 STORY-NORN-MAP）：どの地図も、出入口から出入口へ歩いて行け、着く所は通れる。東門→商店通り→広場→北門、広場→銀鹿亭の通り・西門、森→村、分かれ道→魔女の家がつながる', async () => {
  const { mapQuery } = await import('../src/core/map.js');
  const NEW = ['norn-square', 'norn-east-street', 'norn-kingsroad', 'norn-north-gate', 'norn-west-street', 'norn-south-street', 'erde-forest-east', 'erde-forest-fork', 'erde-deep', 'erde-village', 'norn-ne', 'norn-nw', 'norn-se', 'erde-a1', 'erde-b1', 'erde-c1', 'erde-b3', 'erde-a3', 'erde-a4', 'erde-a5', 'erde-b5', 'erde-c5', 'erde-c4', 'erde-c3', 'erde-mori-1', 'erde-mori-2', 'erde-mori-3', 'erde-mori-4', 'erde-mori-n1', 'erde-mori-n2'];
  const IN = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] };
  for (const id of NEW) {
    const m = d.maps[id], q = mapQuery(m, d.collision);
    const starts = m.exits.map((e) => ({ id: e.id, x: e.x + IN[e.dir][0], y: e.y + IN[e.dir][1] }));
    const seen = new Set([`${starts[0].x},${starts[0].y}`]), todo = [starts[0]];
    while (todo.length) { const c = todo.pop(); for (const [dx, dy] of Object.values(IN)) { const x = c.x + dx, y = c.y + dy, k = `${x},${y}`; if (!seen.has(k) && q.passable(x, y) && !q.exitAt(x, y)) { seen.add(k); todo.push({ x, y }); } } }
    for (const s of starts) assert.ok(seen.has(`${s.x},${s.y}`), `${id}: 出入口 ${s.id} へ歩いて行けない`);
    for (const e of m.exits) { const a = e.to.arrive; assert.ok(mapQuery(d.maps[e.to.map], d.collision).passable(a.x, a.y), `${id}.${e.id} の着く所が通れない`); }
  }
  const link = (a, b) => d.maps[a].exits.some((e) => e.to.map === b);
  for (const [a, b] of [['norn-kingsroad', 'norn-east-street'], ['norn-east-street', 'norn-square'], ['norn-square', 'norn-north-gate'], ['norn-square', 'norn-west-street'], ['norn-west-street', 'erde-forest-east'], ['erde-forest-east', 'erde-forest-fork'], ['erde-forest-fork', 'erde-village'], ['erde-forest-fork', 'erde-b3'], ['erde-b3', 'erde-deep'], ['norn-inn-street', 'norn-south-street'], ['norn-north-gate', 'norn-ne'], ['norn-north-gate', 'norn-nw'], ['norn-ne', 'norn-east-street'], ['norn-nw', 'norn-west-street'], ['norn-east-street', 'norn-se'], ['norn-se', 'norn-south-street'], ['norn-west-street', 'norn-inn-street']]) assert.ok(link(a, b) && link(b, a), `${a} ⇄ ${b}`); // 四地区もふくめ、町じゅうが道でつながる（2026-11-26）
  assert.ok(!link('erde-deep', 'erde-village')); // 魔女の家は村への通り道にしない
});

test('王道の地図：南北の出入口は石畳の道の上にある（道の石畳が消えていないか）', () => {
  // 2026-12-06：生成道具の注記が石畳を足す命令まで止め、東門の外（A2）の王道が芝生だけになったまま公開した
  const bad = [];
  for (const m of Object.values(d.maps)) {
    if (!/^norn-kingsroad(-[ab][0-9])?$/.test(m.id)) continue;
    const paved = m.stage?.paved || [];
    for (const e of m.exits || []) {
      if ((e.dir !== 'up' && e.dir !== 'down') || e.effect === 'nook-in') continue; // 塔の扉（建物の中へ）は道ではない
      const yIn = e.dir === 'up' ? e.y + 1 : e.y - 1;
      for (let k = 0; k < (e.span || 1); k++) if (!paved.some((p) => e.x + k >= p.x && e.x + k < p.x + p.w && yIn >= p.y && yIn < p.y + p.h)) bad.push(`${m.id}.${e.id} (${e.x + k},${yIn})`);
    }
  }
  assert.deepEqual(bad, []);
});
