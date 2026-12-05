// エルデ森林を区画（マス）でならべる（2026-12-05 サニーのマップ案。設計図 production/claude/reports/マップ組み直し_設計図_v01.md と図 v02）。
// 森は 3列（A 西・B まん中・C 東）×5段（1 北〜5 南）。1マス＝1枚の地図（40×22）。道はかならずマスの中を通し、地図のさかいには沿わせない
// （サニー「地図と地図の境界線が道になってる」）。となりのマスへ道が出る辺だけに出入口をあけ、ほかの辺は木でふさぐ。
// 今ある地図（村＝A2・分かれ道＝B2・ノルン寄り＝C2・森の奥）は物語が乗っているので、ここでは作り直さない。新しいマスとのつなぎ目だけ書き足す。
// 使い方：<node> tools/gen-erde-grid.cjs（何度流しても同じ結果）。そのあと tools/build-maps-all.mjs
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maps');
const read = (id) => JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
const write = (m) => fs.writeFileSync(path.join(dir, m.id + '.json'), JSON.stringify(m, null, 2) + '\n');
function rnd(seed) { let x = seed >>> 0 || 1; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }

const W = 40, H = 22, MX = 19, MY = 10; // 出入口：南北は x=19〜21、東西は y=10〜12（どのマスも同じ所なので、つなぎ目がそろう）
const fork = read('erde-forest-fork');
const FOREST_ART = fork.stage.townArt, FOREST_BACK = fork.stage.layers.find((l) => l.band === 'backdrop').items[0], CAM = fork.stage.camera, ORBS = fork.stage.orbs;
const FOREST_RE = fork.randomEncounters; // 第1章の森の敵（道の外だけ）
const TREASURE = { 'fo-ne': { mats: { 光る苔: 2 } }, 'fo-sw': { mats: { 苦い根: 1 } }, 'fo-se': { items: { 気付け薬: 1 } } };

/** 区画の表。id は「erde-」＋列＋段。links：その辺の先（区画の id か、今ある地図の出入口） */
const CELLS = {
  'erde-a3': { title: 'エルデ森林・村の南', seed: 1301, links: { n: { map: 'erde-village', exit: 'south' }, s: 'erde-a4' }, treasures: [[6, 4, 'fo-ne'], [33, 16, 'fo-sw']] },
  'erde-a4': { title: 'エルデ森林・西の小道', seed: 1401, links: { n: 'erde-a3', s: 'erde-a5' }, treasures: [[31, 5, 'fo-se']] },
  'erde-a5': { title: 'エルデ森林・南西のはし', seed: 1501, links: { n: 'erde-a4', e: 'erde-b5' }, treasures: [[8, 15, 'fo-ne'], [30, 6, 'fo-sw']] },
  // 1段目（北のはしは山の壁）：東西に一本。B1 から南へ分かれ道（B2）
  'erde-a1': { title: 'エルデ森林・北西の木立', seed: 1101, links: { e: 'erde-b1' }, treasures: [[7, 6, 'fo-se']] },
  'erde-b1': { title: 'エルデ森林・北の小道', seed: 1201, links: { w: 'erde-a1', e: 'erde-c1', s: { map: 'erde-forest-fork', exit: 'north', arrive: { x: 25, y: 1, dir: 'down' } } }, treasures: [[32, 4, 'fo-ne']] },
  'erde-c1': { title: 'エルデ森林・北東の木立', seed: 1301 + 2, links: { w: 'erde-b1' }, treasures: [[30, 15, 'fo-sw']] },
  // B3：分かれ道と森の奥（魔女の家）のあいだ。物語の「4 探索」はここ（今まで森の奥の入口にあった）
  'erde-b3': { title: 'エルデ森林・森の奥へ', seed: 1601, links: { n: { map: 'erde-forest-fork', exit: 'south', arrive: { x: 16, y: 24, dir: 'up' } }, s: { map: 'erde-deep', exit: 'north', arrive: { x: 16, y: 1, dir: 'down' } } }, treasures: [[7, 16, 'fo-sw']], story: 'story-erde-deep' },
  // 5段目：東西に一本（東は草原へ。草原はまだ）。B5 は魔女の家（森の奥＝B4）の南
  'erde-b5': { title: 'エルデ森林・南の小道', seed: 1701, links: { n: { map: 'erde-deep', exit: 'south', arrive: { x: 17, y: 27, dir: 'up' } }, w: 'erde-a5', e: 'erde-c5' }, treasures: [[33, 4, 'fo-se']] },
  'erde-c5': { title: 'エルデ森林・南東のはし', seed: 1801, links: { w: 'erde-b5' }, treasures: [[10, 5, 'fo-ne']] },
  // C4：魔女の家の東（東は草原へ。草原はまだ）
  // C3：西門の手前。1章ブックヌック（ダンジョン）の入口がある（サニー「1章ブックヌックってところがダンジョンになっていて、ボスがそこにいる」12/5）
  'erde-c3': { title: 'エルデ森林・西門の手前', seed: 1351, links: { n: { map: 'erde-forest-east', exit: 'south', arrive: { x: 24, y: 18, dir: 'up' } } }, treasures: [[6, 15, 'fo-se']], gate: { x: 28.5, door: 30, to: 'erde-bn1' } },
  'erde-c4': { title: 'エルデ森林・魔女の家の東', seed: 1901, links: { w: { map: 'erde-deep', exit: 'east', arrive: { x: 32, y: 13, dir: 'left' } } }, treasures: [[28, 16, 'fo-sw']] },
};
// 出入口の場所と、着いたときの立ち位置（入ってきた辺の内がわ）
const DOOR = { n: [MX, 0, 'up', 'dive'], s: [MX, H - 1, 'down', 'emerge'], w: [0, MY, 'left', 'page'], e: [W - 1, MY, 'right', 'page'] };
const ARRIVE = { n: { x: MX + 1, y: 1, dir: 'down' }, s: { x: MX + 1, y: H - 2, dir: 'up' }, w: { x: 1, y: MY + 1, dir: 'right' }, e: { x: W - 2, y: MY + 1, dir: 'left' } };
const OPP = { n: 's', s: 'n', w: 'e', e: 'w' }, NAME = { n: 'north', s: 'south', w: 'west', e: 'east' };

function build(id, C) {
  const R = rnd(C.seed);
  const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.')));
  const back = [], mid = [], roads = [], paths = [], exits = [], events = [], treasureAt = [];
  const wall = (x, y) => { if (g[y]?.[x] !== undefined) g[y][x] = '#'; };
  const road = (pts, w = 3) => {
    paths.push({ pts: pts.map(([x, y]) => [x + 0.5, y + 0.5]), w: w - 0.6 });
    for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]]; const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]); const rx = Math.max(0, x - 1), ry = Math.max(0, y - 1); roads.push({ x: rx, y: ry, w: Math.min(W, x - 1 + Math.abs(a[0] - b[0]) + w) - rx, h: Math.min(H, y - 1 + Math.abs(a[1] - b[1]) + w) - ry }); }
  };
  // 道：出入口のある辺から、マスのまん中（少しずらす）へ。まっすぐすぎないよう、とちゅうで一度だけ曲げる
  const cx = MX + 1 + Math.round((R() - 0.5) * 8), cy = MY + 1 + Math.round((R() - 0.5) * 4);
  for (const side of Object.keys(C.links)) {
    const [x, y] = DOOR[side], ex = side === 'w' || side === 'e' ? x : x + 1, ey = side === 'n' || side === 's' ? y : y + 1;
    const bend = side === 'n' || side === 's' ? [ex + Math.round((R() - 0.5) * 6), Math.round((ey + cy) / 2)] : [Math.round((ex + cx) / 2), ey + Math.round((R() - 0.5) * 4)];
    road([[ex, ey], [ex, side === 'n' ? 3 : side === 's' ? H - 4 : ey], bend, [cx, cy]].filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]));
    const to = typeof C.links[side] === 'string' ? { map: C.links[side], exit: NAME[OPP[side]], arrive: ARRIVE[OPP[side]] } : { ...C.links[side], arrive: C.links[side].arrive };
    for (let k = 0; k < 3; k++) { const [i, j] = side === 'w' || side === 'e' ? [x, y + k] : [x + k, y]; g[j][i] = 'D'; }
    exits.push({ id: { n: 'north', s: 'south', w: 'west', e: 'east' }[side], x, y, span: 3, dir: DOOR[side][2], effect: DOOR[side][3], to });
  }
  if (C.gate) { // ダンジョンの門（森の試しの区画と同じ古い門の絵。門の暗がりに中の眺め）。門の前まで道
    const G = C.gate, d = G.door;
    road([[cx, cy], [d, cy], [d, 4]]);
    for (let y = 1; y <= 3; y++) for (let x = d - 2; x <= d + 1; x++) g[y][x] = '#';
    g[3][d] = 'D';
    back.push({ asset: 'placeholder:dungeon-gate', x: G.x, y: 1, w: 4, h: 3, standH: 5, zOffset: 0.1, doorExit: 'bn-gate', peek: 'assets/interiors/test-dungeon/peek.webp', peekAspect: 1.6, peekPose: { rel: [0.006, 2.824, 8.144], q: [-0.0872, 0, 0, 0.9962], fov: 75, aspect: 1.6 }, note: '1章ブックヌックの入口（絵は森の試しの区画の古い門を借りている。専用の絵は美術室へ）' });
    exits.push({ id: 'bn-gate', x: d, y: 3, dir: 'up', effect: 'nook-in', to: { map: G.to, exit: 'front-gate', arrive: { x: 12, y: 32, dir: 'up' } } });
  }
  for (const [x, y, kind] of C.treasures || []) { const eid = `sparkle-${id}-${x}-${y}`, flag = `sparkle.${id}.${x}-${y}`; events.push({ id: eid, x, y, trigger: 'examine', sparkle: { flag }, status: 'provisional', pages: [{ when: { flags: { [flag]: true } }, dialogue: 'sparkle.empty' }, { dialogue: `sparkle.${kind}`, set: { flags: { [flag]: true } }, give: TREASURE[kind] }] }); treasureAt.push([x, y]); }
  // 落とし物へは、道から木のない細い小道（けもの道）を残す。L字にまん中の道へ（木でかこまれて届かない、をなくす）
  const trail = new Set(); for (const [tx, ty] of treasureAt) { const sx = Math.sign(cx - tx), sy = Math.sign(cy - ty); for (let x = tx; x !== cx + sx && sx; x += sx) trail.add(x + ',' + ty); for (let y = ty; y !== cy + sy && sy; y += sy) trail.add(cx + ',' + y); }
  if (C.story) { // 物語の出来事を、今ある場所（ほかの地図）から写す。何度流しても同じになるよう、もとの地図から消したあとはこの区画の前の版から
    let ev = null; for (const src of ['erde-deep', id]) { try { const m = read(src); const k = m.events.findIndex((e) => e.id === C.story); if (k >= 0) { ev = m.events[k]; if (src !== id) { m.events.splice(k, 1); write(m); } break; } } catch (e) {} }
    if (ev) events.push({ ...ev, x: MX + 1, y: 3, rx: 1, note: '第1章 v02「4 探索」。2026-12-05 マップ組み直しで森の奥の入口から B3 へ（tools/gen-erde-grid.cjs）' });
  }
  const onRoad = (x, y) => roads.some((r) => x >= r.x - 1 && x < r.x + r.w + 1 && y >= r.y - 1 && y < r.y + r.h + 1);
  const nearT = (x, y) => treasureAt.some(([tx, ty]) => Math.abs(tx - x) <= 1 && Math.abs(ty - y) <= 1);
  // 森：道に近いほど木が多い（gen-norn-town.cjs の M.forest と同じ決め方。板は1マップ140枚まで）。道の手前4マスは低いやぶ・岩だけ
  const near = (x, y) => Math.min(...roads.map((r) => Math.hypot(Math.max(r.x - x, 0, x - (r.x + r.w - 1)), Math.max(r.y - y, 0, y - (r.y + r.h - 1)))), 99);
  const cells = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.' && !onRoad(x, y) && !nearT(x, y) && !trail.has(x + ',' + y)) cells.push({ x, y, k: near(x, y) * (0.6 + R()) });
  cells.sort((a, b) => a.k - b.k);
  for (const { x, y } of cells) {
    if (back.length + mid.length >= 140) break;
    const r = R(), front = roads.some((q) => x >= q.x && x < q.x + q.w && y >= q.y + q.h && y < q.y + q.h + 4);
    if (r < 0.45 && !front) { const s = Math.round((4.4 + R() * 1.4) * 10) / 10; wall(x, y); back.push({ asset: 'placeholder:pine', x, y, w: 1, h: 1, standH: s, zOffset: 0, showH: s }); }
    else if (r < 0.6) { const bush = R() < 0.65, s = bush ? 1 : 0.8; wall(x, y); mid.push({ asset: `placeholder:${bush ? 'bush' : 'rock'}`, x, y, w: 1, h: 1, standH: s, zOffset: 0.02, showH: s }); }
  }
  const first = Object.keys(C.links)[0];
  write({
    format: 'sternenring-next-map', version: 1, id, title: C.title, kind: 'exterior', status: 'provisional',
    provenance: '2026-12-05 サニーのマップ案（森 3列×5段）から tools/gen-erde-grid.cjs で作った区画。木・道のくねり・落とし物の場所は仮。',
    width: W, height: H, tileSize: 32, legend: { '.': 'floor', '#': 'wall', D: 'door' },
    ground: { tileset: 'tiles.pipoya-town', fill: 'paving', wall: 'wall', rows: null },
    exits, spawns: { default: ARRIVE[first] }, events, roads,
    collision: g.map((r) => r.join('')),
    stage: { camera: CAM, floor: 'soil', townArt: C.gate ? { ...FOREST_ART, boards: { ...FOREST_ART.boards, 'dungeon-gate': 'gate_old.webp' } } : FOREST_ART, paths, orbs: ORBS, layers: [{ band: 'backdrop', items: [{ ...FOREST_BACK, w: W }] }, { band: 'back', items: back }, { band: 'mid', items: mid }, { band: 'actors', items: [] }, { band: 'front', items: [] }] },
    randomEncounters: FOREST_RE,
  });
}
for (const [id, C] of Object.entries(CELLS)) build(id, C);

// ---- 今ある地図へのつなぎ目 ----
{ // 村（A2）の南のはし：柵と花壇のあいだ（x 17〜19）を南へ。土の道も足す
  const m = read('erde-village'), x0 = 17;
  m.exits = m.exits.filter((e) => e.id !== 'south');
  m.exits.push({ id: 'south', x: x0, y: m.height - 1, span: 3, dir: 'down', effect: 'emerge', to: { map: 'erde-a3', exit: 'north', arrive: ARRIVE.n } });
  m.collision = m.collision.map((row, y) => (y === m.height - 1 ? row.slice(0, x0) + 'DDD' + row.slice(x0 + 3) : row));
  m.stage.dirtRoads = (m.stage.dirtRoads || []).filter((r) => !(r.x === x0 && r.y === 10)); m.stage.dirtRoads.push({ x: x0, y: 10, w: 3, h: m.height - 10 });
  write(m);
}
/** 今ある地図に道を引く（木・やぶ・岩をどけ、通れるようにして、道の絵と道あつかいを足す） */
function carve(m, pts, w = 3) {
  const cells = new Set();
  for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]]; for (let y = Math.min(a[1], b[1]) - 1; y <= Math.max(a[1], b[1]) + 1; y++) for (let x = Math.min(a[0], b[0]) - 1; x <= Math.max(a[0], b[0]) + 1; x++) if (x > 0 && y > 0 && x < m.width - 1 && y < m.height - 1) cells.add(x + ',' + y); }
  const small = (it) => /placeholder:(pine|bush|rock)$/.test(it.asset);
  for (const L of m.stage.layers) for (const it of L.items || []) if (!small(it) && it.x != null && L.band !== 'backdrop' && it.solid !== false && !it.prop) for (let y = it.y; y < it.y + (it.h || 1); y++) for (let x = it.x; x < it.x + (it.w || 1); x++) cells.delete(x + ',' + y); // 家・庭の物の足もとは空けない
  for (const L of m.stage.layers) if (L.items) L.items = L.items.filter((it) => !(small(it) && cells.has(it.x + ',' + it.y)));
  m.collision = m.collision.map((row, y) => row.split('').map((c, x) => (cells.has(x + ',' + y) && c === '#' ? '.' : c)).join(''));
  const key = JSON.stringify(pts); m.stage.paths = (m.stage.paths || []).filter((p) => JSON.stringify(p.src) !== key); m.stage.paths.push({ pts: pts.map(([x, y]) => [x + 0.5, y + 0.5]), w: w - 0.6, src: pts });
  m.roads = (m.roads || []).filter((r) => r.src !== key);
  for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]]; const x = Math.min(a[0], b[0]) - 1, y = Math.min(a[1], b[1]) - 1; m.roads.push({ x, y, w: Math.abs(a[0] - b[0]) + w, h: Math.abs(a[1] - b[1]) + w, src: key }); }
}
/** 今ある地図のはしに出入口（3マス）をあける */
function door(m, id, side, at, to) {
  const [x, y] = side === 'n' ? [at, 0] : side === 's' ? [at, m.height - 1] : side === 'w' ? [0, at] : [m.width - 1, at];
  m.exits = m.exits.filter((e) => e.id !== id);
  m.exits.push({ id, x, y, span: 3, dir: DOOR[side][2], effect: DOOR[side][3], to });
  m.collision = m.collision.map((row, j) => row.split('').map((c, i) => ((side === 'n' || side === 's') ? (j === y && i >= x && i < x + 3) : (i === x && j >= y && j < y + 3)) ? 'D' : c).join(''));
}
{ // 分かれ道（B2）：北の出口から B1 へ。南の出口は B3 へ（今まで森の奥へ直接）
  const m = read('erde-forest-fork');
  carve(m, [[25, 1], [25, 6], [24, 11]]); door(m, 'north', 'n', 24, { map: 'erde-b1', exit: 'south', arrive: ARRIVE.s });
  m.exits.find((e) => e.id === 'south').to = { map: 'erde-b3', exit: 'north', arrive: ARRIVE.n };
  write(m);
}
{ // 森の奥（B4・魔女の家）：北は B3 から。南の出口から B5、東の出口から C4
  const m = read('erde-deep');
  m.exits.find((e) => e.id === 'north').to = { map: 'erde-b3', exit: 'south', arrive: ARRIVE.s };
  carve(m, [[17, 23], [17, 28]]); door(m, 'south', 's', 16, { map: 'erde-b5', exit: 'north', arrive: ARRIVE.n });
  carve(m, [[9, 13], [32, 13]]); door(m, 'east', 'e', 12, { map: 'erde-c4', exit: 'west', arrive: ARRIVE.w });
  write(m);
}
{ // ノルン寄り（C2）：南の出口から西門の手前（C3）へ
  const m = read('erde-forest-east');
  carve(m, [[23, 7], [24, 12], [24, 18]]); door(m, 'south', 's', 23, { map: 'erde-c3', exit: 'north', arrive: ARRIVE.n });
  write(m);
}
{ // 1章ブックヌック（ダンジョン）：森の試しのダンジョン（test-dungeon）の形と見た目を借りる。レバーの仕掛け・番人・祭壇は外し、奥の部屋で男に追いつく
  const t = read('test-dungeon'), id = 'erde-bn1';
  const m = JSON.parse(JSON.stringify(t));
  Object.assign(m, { id, title: '1章ブックヌック', provenance: '2026-12-05 サニーのマップ案「1章ブックヌック（ダンジョン）、ボスはそこにいる」。形と見た目は test-dungeon（森の試しのダンジョン）から tools/gen-erde-grid.cjs で写した仮。' });
  delete m.gates; delete m.encounters;
  m.exits = [{ ...t.exits[0], to: { map: 'erde-c3', exit: 'bn-gate', arrive: { x: 30, y: 4, dir: 'down' } } }];
  m.events = t.events.filter((e) => e.id.startsWith('sparkle-')).map((e) => { const c = JSON.parse(JSON.stringify(e).replaceAll('sparkle-du-', 'sparkle-bn1-')); const old = e.sparkle.flag, nf = old.replace('sparkle.du-', 'sparkle.erde-bn1.'); c.sparkle.flag = nf; for (const p of c.pages) { if (p.when?.flags?.[old] !== undefined) p.when.flags = { [nf]: p.when.flags[old] }; if (p.set?.flags?.[old] !== undefined) p.set.flags = { [nf]: p.set.flags[old] }; } return c; }); // 落とし物の旗は、試しのダンジョンと分ける（言葉はそのまま）
  // 男に追いつく所（今まで森の奥の北の木立）：まん中の広い部屋を横切る所。物語の旗・会話・戦いはそのまま
  let ev = null; for (const src of ['erde-deep', id]) { try { const s2 = read(src); const k = s2.events.findIndex((e) => e.id === 'story-erde-catch'); if (k >= 0) { ev = s2.events[k]; if (src !== id) { s2.events.splice(k, 1); write(s2); } break; } } catch (e) {} }
  if (ev) m.events.push({ ...ev, x: 12, y: 9, rx: 7, ry: 0, note: '第1章 v02「5 追いつく」と決戦。2026-12-05 マップ組み直しで森の奥から1章ブックヌックの奥へ（tools/gen-erde-grid.cjs）' });
  write(m);
}
// a3 の北の出入口が着く所：村の南の出入口のすぐ内がわ
{ const m = read('erde-a3'); m.exits.find((e) => e.id === 'north').to.arrive = { x: 18, y: 18, dir: 'up' }; write(m); }

// ---- 地図の一覧（world.json）と、地図ごとの曲（audio.json の森の曲）に足す ----
{
  const wp = path.join(__dirname, '..', 'data', 'world.json'), ap = path.join(__dirname, '..', 'data', 'audio.json');
  const wtxt = fs.readFileSync(wp, 'utf8'), atxt = fs.readFileSync(ap, 'utf8');
  const ids = [...Object.keys(CELLS), 'erde-bn1'];
  // どちらも「"erde-forest-east"」の行のあとに足す（JSON の並びと書き方をそのまま残すため、文字で足す）
  let w = wtxt; for (const id of ids.slice().reverse()) if (!w.includes(`"${id}"`)) w = w.replace(/(\n(\s*)"erde-forest-east",)/, `$1\n$2"${id}",`);
  let a = atxt; for (const id of ids.slice().reverse()) if (!a.includes(`"${id}":`)) a = a.replace(/(\n(\s*)"erde-forest-east": "([^"]+)",)/, `$1\n$2"${id}": "$3",`);
  if (w !== wtxt) fs.writeFileSync(wp, w); if (a !== atxt) fs.writeFileSync(ap, a);
}
