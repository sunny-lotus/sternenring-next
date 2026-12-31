// エルデ森林を区画（マス）でならべる（2026-12-05 サニーのマップ案。設計図 production/claude/reports/マップ組み直し_設計図_v01.md と図 v02）。
// 森は 3列（A 西・B まん中・C 東）×5段（1 北〜5 南）。1マス＝1枚の地図（40×22）。道はかならずマスの中を通し、地図のさかいには沿わせない
// （サニー「地図と地図の境界線が道になってる」）。となりのマスへ道が出る辺だけに出入口をあけ、ほかの辺は木でふさぐ。
// 今ある地図（村＝A2・分かれ道＝B2・ノルン寄り＝C2・森の奥）は物語が乗っているので、ここでは作り直さない。新しいマスとのつなぎ目だけ書き足す。
// 2026-12-31：1章ブックヌックは1枚絵の部屋（tools/gen-mori-maps.mjs）に入れかえた。これを流すと前の迷路 erde-bn1 と前の門にもどるので、流したら必ずつづけて gen-mori-maps.mjs を流す。
// 使い方：<node> tools/gen-erde-grid.cjs（何度流しても同じ結果）。そのあと tools/apply-ch1-v07.cjs（1章ブックヌック erde-bn1 の物語の出来事を入れなおす）と tools/build-maps-all.mjs
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maps');
const ORIG = new Map(); const read = (id) => { const t = fs.readFileSync(path.join(dir, id + '.json'), 'utf8'); if (!ORIG.has(id)) ORIG.set(id, t); return JSON.parse(t); };
// 中身が流す前と同じで並び順だけちがう時は、流す前の文をそのまま残す（流すたびに広場・宿の通りの paved や板の順が入れかわり、差分が出ていた。2026-12-06 自動改善）
const canon = (v) => (Array.isArray(v) ? (v.every((x) => x && typeof x === 'object') ? v.map(canon).map((x) => JSON.stringify(x)).sort() : v.map(canon)) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
/** 町の外の旅人の言葉（シナリオ室 2026-12-10 STORY-ROAD-TRAVELERS。昼夜共通・4つから1つ） */
const ROAD_TALK = [{ dialogue: 'life.walker.road' }];
const write = (m) => { const f = path.join(dir, m.id + '.json'), o = ORIG.get(m.id); const text = o !== undefined && JSON.stringify(canon(JSON.parse(o))) === JSON.stringify(canon(m)) ? o : JSON.stringify(m, null, 2) + '\n'; let cur = null; try { cur = fs.readFileSync(f, 'utf8'); } catch (e) {} if (cur !== text) fs.writeFileSync(f, text); };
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
  'erde-c5': { title: 'エルデ森林・南東のはし', seed: 1801, links: { w: 'erde-b5', e: 'meadow-sw' }, treasures: [[10, 5, 'fo-ne']] },
  // C4：魔女の家の東（東は草原へ。草原はまだ）
  // C3：西門の手前。1章ブックヌック（ダンジョン）の入口がある（サニー「1章ブックヌックってところがダンジョンになっていて、ボスがそこにいる」12/5）
  'erde-c3': { title: 'エルデ森林・西門の手前', seed: 1351, links: { n: { map: 'erde-forest-east', exit: 'south', arrive: { x: 24, y: 18, dir: 'up' } } }, treasures: [[6, 15, 'fo-se']], gate: { door: 30, to: 'erde-bn1' } },
  'erde-c4': { title: 'エルデ森林・魔女の家の東', seed: 1901, links: { e: 'meadow-w', w: { map: 'erde-deep', exit: 'east', arrive: { x: 32, y: 13, dir: 'left' } } }, treasures: [[28, 16, 'fo-sw']] },
  // ノルンの南の草原：3列×2段（キュー775-4。サニーの地図 12/5）。どの段も左右に道が通る。まん中の列は北のノルン南門から南へ。東のはし（王道）はまだ
  'meadow-w': { look: 'meadow', title: 'ノルン南の草原・西', seed: 2101, links: { w: 'erde-c4', e: 'meadow-c' }, treasures: [[8, 5, 'fo-se']] },
  'meadow-c': { look: 'meadow', title: 'ノルン南の草原・南門の前', seed: 2201, links: { n: { map: 'norn-south-street', exit: 'south-gate', arrive: { x: 12, y: 25, dir: 'up' } }, w: 'meadow-w', e: 'meadow-e', s: 'meadow-s' }, treasures: [[33, 16, 'fo-ne']], deco: { flowers: [[15, 1], [25, 1], [17, 2], [24, 2], [18, 5], [25, 5], [19, 8], [26, 8], [13, 8], [10, 13]], signs: [[15, 15]] }, walkers: [{ id: 'meadow-c-w1', sprite: 'mob01', path: [[21, 5], [22, 7], [18, 12]], speed: 0.6, wait: 2600 }, { id: 'meadow-c-w2', sprite: 'mob02', path: [[33, 11], [28, 10], [21, 12]], speed: 0.7, wait: 3000 }] },
  'meadow-e': { look: 'meadow', title: 'ノルン南の草原・東', seed: 2301, links: { w: 'meadow-c', e: 'norn-kingsroad-a4' }, treasures: [[30, 5, 'fo-sw']] },
  'meadow-sw': { look: 'meadow', title: 'ノルン南の草原・南西', seed: 2401, links: { w: 'erde-c5', e: 'meadow-s' }, treasures: [[10, 16, 'fo-sw']] },
  'meadow-s': { look: 'meadow', title: 'ノルン南の草原・南', seed: 2501, links: { n: 'meadow-c', w: 'meadow-sw', e: 'meadow-se' }, treasures: [[7, 4, 'fo-se']] },
  'meadow-se': { look: 'meadow', title: 'ノルン南の草原・南東', seed: 2601, links: { w: 'meadow-s', e: 'norn-kingsroad-a5' }, treasures: [[31, 15, 'fo-ne']] },
  // 東の王道：2列（A＝ノルン寄り・B＝東）×5段（キュー775-5。サニー「王道も全て右と左はつながってるよ」）。A2 は今ある「東門の外・王道」（norn-kingsroad）。
  // 1段目の北に、カルディアとガステルの大門（門の先はまだ通れない。調べると今の門の言葉）
  'norn-kingsroad-a1': { look: 'kingsroad', title: '王道・カルディアの門の前', seed: 3101, northGate: 'kardia', links: { e: 'norn-kingsroad-b1', s: { map: 'norn-kingsroad', exit: 'north', arrive: { x: 34, y: 1, dir: 'down' } } } },
  'norn-kingsroad-b1': { look: 'kingsroad', title: '王道・ガステルの門の前', seed: 3201, northGate: 'gastel', links: { w: 'norn-kingsroad-a1', s: 'norn-kingsroad-b2' } },
  'norn-kingsroad-b2': { look: 'kingsroad', title: '王道・東', seed: 3202, links: { w: { map: 'norn-kingsroad', exit: 'east', arrive: { x: 38, y: 6, dir: 'left' } }, n: 'norn-kingsroad-b1', s: 'norn-kingsroad-b3' } },
  'norn-kingsroad-a3': { look: 'kingsroad', title: '王道・南へ', seed: 3103, links: { n: { map: 'norn-kingsroad', exit: 'south', arrive: { x: 34, y: 30, dir: 'up' } }, e: 'norn-kingsroad-b3', s: 'norn-kingsroad-a4' } },
  'norn-kingsroad-b3': { look: 'kingsroad', title: '王道・東の道', seed: 3203, links: { w: 'norn-kingsroad-a3', n: 'norn-kingsroad-b2', s: 'norn-kingsroad-b4' } },
  'norn-kingsroad-a4': { look: 'kingsroad', title: '王道・草原の東', seed: 3104, links: { w: 'meadow-e', e: 'norn-kingsroad-b4', n: 'norn-kingsroad-a3', s: 'norn-kingsroad-a5' } },
  'norn-kingsroad-b4': { look: 'kingsroad', title: '王道・東の野', seed: 3204, links: { w: 'norn-kingsroad-a4', n: 'norn-kingsroad-b3', s: 'norn-kingsroad-b5' } },
  'norn-kingsroad-a5': { look: 'kingsroad', title: '王道・南のはし', seed: 3105, links: { w: 'meadow-se', e: 'norn-kingsroad-b5', n: 'norn-kingsroad-a4' } },
  'norn-kingsroad-b5': { look: 'kingsroad', title: '王道・南東のはし', seed: 3205, links: { w: 'norn-kingsroad-a5', n: 'norn-kingsroad-b4' } },
};
// 王道の絵：今の王道（東門の外）と同じ町の絵。道（roads）は石畳、ほかは芝生。奥は王道の景色（カルディア・ガステル・レグナス城）
const KROAD = read('norn-kingsroad'), KR_ART = KROAD.stage.townArt, KR_BACK = KROAD.stage.layers.find((l) => l.band === 'backdrop').items[0], KR_ORBS = KROAD.stage.orbs;
// 王道の道：左（A）と右（B）の道を、地図のさかい（A の東のはし・B の西のはし）に寄せる。あいだは並木1列だけ（サニー「左と右の道の間隔は狭く並木が1列だけ」12/6）
// 王道の左右（A↔B）をつなぐ口：段のまん中のほかに上と下にも（サニー「王道は東と西のエリアを繋ぐところは多めに」12/6）。門の前の段は広場の中にも
const krSideRows = (id, C, side) => { const L = C.links?.[side]; if (C.look !== 'kingsroad' || !L || (side !== 'w' && side !== 'e')) return []; if (typeof L === 'string' && /kingsroad/.test(L)) return C.northGate ? [4, 7, 16] : [4, 16]; if (id === 'norn-kingsroad-b2' && side === 'w') return [16]; return []; };
const krRowsAll = (id, C) => [MY, ...krSideRows(id, C, 'w'), ...krSideRows(id, C, 'e')];
const krCol = (id) => (/-a[0-9]$/.test(id) || id === 'norn-kingsroad' ? { x0: 30, x1: 38, door: 33, mx: W - 1 } : { x0: 1, x1: 9, door: 4, mx: 0 });
// 遠くのカルディアの第三城壁（サニー「第3城壁がない」12/6）：北の門の段から離れるほど低く沈めて、遠くに見せる
// 王道の北の門の段より南には、地図の奥のはしに壁の板を立てない（小さくしても「すぐ後ろが壁」に見えた。サニー「王道の南側の背景が城壁なのは変、王道が続く背景遠くに城壁がある背景」12/6）。道が続いて遠くに城壁が見える遠景の絵は美術室に依頼中
const KR_GATES = { kardia: { asset: 'placeholder:kardia-great-gate', x: 9, y: 1, w: 9, h: 3, standH: 11, zOffset: 0.08, showH: 11 }, gastel: { asset: 'placeholder:gastel-great-gate', x: 22, y: 1, w: 9, h: 3, standH: 11, zOffset: 0.08, showH: 11 } }; // 今の王道にあった大門の板（A2 からは消して1段目へ。何度流しても同じになるよう、ここに書く）
// 草原の奥はノルンの壁と町並み（サニー「平原の背景はノルンの壁と街並みにしたい」12/6）：南の通りと同じ背景の絵
const NORN_BACK = read('norn-south-street').stage.layers.find((l) => l.band === 'backdrop').items[0];
// 草原の絵：森の板（やぶ・岩・野の花・広葉の木）に、地面は町の芝生（土の小道はそのまま森の小道の絵）
const FOREST_WALL_ART = { ...FOREST_ART, boards: { ...FOREST_ART.boards, 'third-wall': '../town/norn/third_wall.webp' } }; // 森の北の段：奥は城壁（サニー「北の森の背景は城壁に」12/6）
const MEADOW_ART = { ...FOREST_ART, ground: { soil: '../town/norn/tex_grass.webp', path: FOREST_ART.ground.path }, boards: { ...FOREST_ART.boards, 'tree-broad': 'tree_broad.webp', wildflowers: 'garden_wildflowers_patch.webp', 'town-wall': '../town/norn/town_wall.webp', 'gate-tower': '../town/norn/gate_tower.webp' } };
// 草原の北の段（ノルンのすぐ南）：奥にノルンの城壁を立てる。南門のある段（北に出入口）は、門のところをあけて門の塔を2本（サニー「平原の背景はノルンの壁と街並みにしたい」12/6。遠景の絵だけでは壁が小さかった）
// 草原の南の段：ノルンからはなれているので、遠景の絵を下へ沈めて、町並みは見えず遠くに城壁とお城（サニー「草原の南側の背景は草原にするか、遠くに城壁がある背景」12/6）
const backFor = (id, C) => (C.look === 'meadow' ? (/^meadow-s/.test(id) ? FOREST_BACK : NORN_BACK) : FOREST_BACK); // 南の草原は町から遠いので、奥は森（町の背景を沈めると空っぽの空になった 12/6）
const topWall = (id) => (/^erde-[abc]1$/.test(id) ? [{ asset: 'placeholder:third-wall', x: 0, y: 0.4, w: W, h: 1, standH: 8, forestWall: true, note: '森の北は城壁（通れない）' }] : []);
const nornWall = (id, C) => { if (!/^meadow-[wce]$/.test(id)) return []; const seg = (x0, x1) => ({ asset: 'placeholder:town-wall', x: x0, y: 0.5, w: x1 - x0, h: 1, standH: 4.2, nornWall: true }); return C.links.n ? [seg(0, MX - 1), seg(MX + 4, W)] : [seg(0, W)]; };
// 出入口の場所と、着いたときの立ち位置（入ってきた辺の内がわ）
const DOOR = { n: [MX, 0, 'up', 'dive'], s: [MX, H - 1, 'down', 'emerge'], w: [0, MY, 'left', 'page'], e: [W - 1, MY, 'right', 'page'] };
const ARRIVE = { n: { x: MX + 1, y: 1, dir: 'down' }, s: { x: MX + 1, y: H - 2, dir: 'up' }, w: { x: 1, y: MY + 1, dir: 'right' }, e: { x: W - 2, y: MY + 1, dir: 'left' } };
const BN = { W: 37, H: 30, door: 17 }; // 1章ブックヌックの大きさと、南の入口（x 17〜19）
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
    const KC = C.look === 'kingsroad' ? krCol(id) : null, [x, y] = KC && (side === 'n' || side === 's') ? [KC.door, DOOR[side][1]] : DOOR[side], ex = side === 'w' || side === 'e' ? x : x + 1, ey = side === 'n' || side === 's' ? y : y + 1;
    const bend = side === 'n' || side === 's' ? [ex + Math.round((R() - 0.5) * 6), Math.round((ey + cy) / 2)] : [Math.round((ex + cx) / 2), ey + Math.round((R() - 0.5) * 4)];
    if (C.look !== 'kingsroad') road([[ex, ey], [ex, side === 'n' ? 3 : side === 's' ? H - 4 : ey], bend, [cx, cy]].filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]));
    const to = typeof C.links[side] === 'string' ? { map: C.links[side], exit: NAME[OPP[side]], arrive: KC && (side === 'n' || side === 's') ? { ...ARRIVE[OPP[side]], x: KC.door + 1 } : ARRIVE[OPP[side]] } : { ...C.links[side], arrive: C.links[side].arrive };
    for (let k = 0; k < 3; k++) { const [i, j] = side === 'w' || side === 'e' ? [x, y + k] : [x + k, y]; g[j][i] = 'D'; }
    exits.push({ id: { n: 'north', s: 'south', w: 'west', e: 'east' }[side], x, y, span: 3, dir: DOOR[side][2], effect: DOOR[side][3], to });
    krSideRows(id, C, side).forEach((ry, k) => { for (let j = 0; j < 3; j++) g[ry + j][x] = 'D'; const b2 = typeof C.links[side] !== 'string';
      exits.push({ id: NAME[side] + '-' + (k + 2), x, y: ry, span: 3, dir: DOOR[side][2], effect: DOOR[side][3], to: { map: b2 ? 'norn-kingsroad' : C.links[side], exit: NAME[OPP[side]] + '-' + (k + 2), arrive: { x: side === 'w' ? (b2 ? 38 : W - 2) : 1, y: b2 ? ry : ry + 1, dir: side === 'w' ? 'left' : 'right' } } }); });
  }
  if (C.gate) { // 1章ブックヌックへ：森の中に、本のあいだに立つブックヌック（箱の飾り）が置いてあり、そのアーチから中（深い森のダンジョン）へ入る
    // （サニー「ヌックな感じが全然ない」「そのフィールドにブックヌックが置いてあって入るとダンジョン」12/6。絵は Claude の仮：美術室へ依頼）
    const d = C.gate.door;
    road([[cx, cy], [d, cy], [d, 4]]);
    for (let y = 1; y <= 3; y++) for (let x = d - 2; x <= d + 1; x++) g[y][x] = '#';
    g[3][d] = 'D';
    back.push({ asset: 'placeholder:book-nook', x: d - 2, y: 1, w: 4, h: 3, standH: 5.6, showH: 5.6, zOffset: 0.1, doorExit: 'bn-gate', note: '1章ブックヌックの入口（仮の絵 assets/forest/booknook_placeholder.webp：Claude が描いたつなぎ。美術室の絵が来たら入れかえる）' });
    exits.push({ id: 'bn-gate', x: d, y: 3, dir: 'up', effect: 'nook-in', to: { map: C.gate.to, exit: 'front-gate', arrive: { x: BN.door + 1, y: BN.H - 2, dir: 'up' } } });
  }

  if (C.northGate) { // 北のはしに大門（3段の壁と門の板）。門の前の3マスは調べると今の言葉。門の先は通れない
    for (let y = 1; y <= 3; y++) for (let x = 1; x < W - 1; x++) g[y][x] = '#';
    const gt = KR_GATES[C.northGate] || KR_GATES.kardia;
    const gd = krCol(id).door; back.push({ asset: 'placeholder:third-wall', x: 1, y: 1, w: W - 2, h: 3, standH: 8, zOffset: 0.02 }, { ...gt, x: gd - 3, y: 1 });
    for (let k = 0; k < 3; k++) events.push({ id: `${C.northGate}-gate-${gd + k}`, x: gd + k, y: 4, trigger: 'examine', status: 'provisional', pages: [{ dialogue: C.northGate === 'kardia' ? 'map.norn.gate-permit' : 'map.norn.gate-gastel' }] });
  }
  for (const [x, y, kind] of C.treasures || []) { const eid = `sparkle-${id}-${x}-${y}`, flag = `sparkle.${id}.${x}-${y}`; events.push({ id: eid, x, y, trigger: 'examine', sparkle: { flag }, status: 'provisional', pages: [{ when: { flags: { [flag]: true } }, dialogue: 'sparkle.empty' }, { dialogue: `sparkle.${kind}`, set: { flags: { [flag]: true } }, give: TREASURE[kind] }] }); treasureAt.push([x, y]); }
  // 落とし物へは、道から木のない細い小道（けもの道）を残す。L字にまん中の道へ（木でかこまれて届かない、をなくす）
  const trail = new Set(); for (const [tx, ty] of treasureAt) { const sx = Math.sign(cx - tx), sy = Math.sign(cy - ty); for (let x = tx; x !== cx + sx && sx; x += sx) trail.add(x + ',' + ty); for (let y = ty; y !== cy + sy && sy; y += sy) trail.add(cx + ',' + y); }
  if (C.story) { // 物語の出来事を、今ある場所（ほかの地図）から写す。何度流しても同じになるよう、もとの地図から消したあとはこの区画の前の版から
    let ev = null; for (const src of ['erde-deep', id]) { try { const m = read(src); const k = m.events.findIndex((e) => e.id === C.story); if (k >= 0) { ev = m.events[k]; if (src !== id) { m.events.splice(k, 1); write(m); } break; } } catch (e) {} }
    if (ev) events.push({ ...ev, x: MX + 1, y: 3, rx: 1, note: '第1章 v02「4 探索」。2026-12-05 マップ組み直しで森の奥の入口から B3 へ（tools/gen-erde-grid.cjs）' });
  }
  if (C.look === 'kingsroad') { // 王道は左（A）と右（B）の地図に1本ずつ、まっすぐ南北に（今の王道 A2 と同じ幅 x 13〜25）。左右へは段のまん中で横切る（サニー「王道は左マップと右マップに2本あるイメージ」12/6）
    const KR = krCol(id), top = C.links.n ? 0 : C.northGate ? 4 : 1, bot = C.links.s ? H - 1 : H - 2;
    roads.push({ x: KR.x0, y: top, w: KR.x1 - KR.x0 + 1, h: bot - top + 1 });
    if (C.northGate) roads.push({ x: 1, y: 4, w: W - 2, h: 6, plaza: true }); // 門の前は広い広場（サニー「王道、門の前は基本広く広場に」12/6）
    for (const side of ['w', 'e']) if (C.links[side]) for (const ry of [MY, ...krSideRows(id, C, side)]) roads.push(side === 'w' ? { x: 0, y: ry, w: KR.x1 + 1, h: 3 } : { x: KR.x0, y: ry, w: W - KR.x0, h: 3 }); // 横の口は道の上まで通す（はしの1マスだけだと縦の道あつかいになり、わだちが横切った）
  }
  const onRoad = (x, y) => roads.some((r) => x >= r.x - 1 && x < r.x + r.w + 1 && y >= r.y - 1 && y < r.y + r.h + 1);
  const nearT = (x, y) => treasureAt.some(([tx, ty]) => Math.abs(tx - x) <= 1 && Math.abs(ty - y) <= 1);
  // 森：道に近いほど木が多い（gen-norn-town.cjs の M.forest と同じ決め方。板は1マップ140枚まで）。道の手前4マスは低いやぶ・岩だけ
  const near = (x, y) => Math.min(...roads.map((r) => Math.hypot(Math.max(r.x - x, 0, x - (r.x + r.w - 1)), Math.max(r.y - y, 0, y - (r.y + r.h - 1)))), 99);
  const cells = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.' && !onRoad(x, y) && !nearT(x, y) && !trail.has(x + ',' + y)) cells.push({ x, y, k: near(x, y) * (0.6 + R()) });
  cells.sort((a, b) => a.k - b.k);
  if (C.look === 'meadow' && /^meadow-[wce]$/.test(id) && C.links.n) back.push({ asset: 'placeholder:gate-tower', x: MX - 2, y: 0, w: 2, h: 1, standH: 8, zOffset: 0.05 }, { asset: 'placeholder:gate-tower', x: MX + 3, y: 0, w: 2, h: 1, standH: 8, zOffset: 0.05 }); // 南門の門の塔
  if (C.look === 'meadow') { // 草原：ひらけた草地。はしだけに広葉の木（ここから先は出られない、のしるし）、中はぽつぽつ やぶ・岩・野の花
    const edge = (x, y) => Math.min(x, y, W - 1 - x, H - 1 - y);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (back.length + mid.length >= 140) break;
      if (g[y][x] !== '.' || onRoad(x, y) || nearT(x, y) || trail.has(x + ',' + y)) continue;
      const r = R(), e = edge(x, y);
      if (e <= 1 && r < (e === 1 && y > 1 ? 0.3 : 0.5)) { const sh = Math.round((3.6 + R() * 1.2) * 10) / 10; wall(x, y); back.push({ asset: 'placeholder:tree-broad', x, y, w: 1, h: 1, standH: sh, zOffset: 0, showH: sh }); }
      else if (e > 1 && r < 0.025) { wall(x, y); mid.push({ asset: 'placeholder:bush', x, y, w: 1, h: 1, standH: 1, zOffset: 0.02, showH: 1 }); }
      else if (e > 1 && r < 0.04) { wall(x, y); mid.push({ asset: 'placeholder:rock', x, y, w: 1, h: 1, standH: 0.8, zOffset: 0.02, showH: 0.8 }); }
      else if (e > 1 && r < 0.075) mid.push({ asset: 'placeholder:wildflowers', x, y, w: 1, h: 1, standH: 0.5, zOffset: 0.01, showH: 0.5, solid: false });
    }
    { /* 花のかたまり：ぽつぽつだけだと見開きで見て草原がからっぽだったので、道から少しはなれた所に3〜5株の花だまりを6つ（さわれない飾り。2026-12-06 自動改善）。並びを変えないよう別の乱数で */
      const Q = rnd(C.seed * 7 + 13), has = (x, y) => mid.some((i) => i.x === x && i.y === y) || back.some((i) => i.x === x && i.y === y);
      for (let n = 0, tries = 0; n < 6 && tries < 200; tries++) {
        const x = 3 + Math.floor(Q() * (W - 6)), y = 3 + Math.floor(Q() * (H - 6));
        if (g[y][x] !== '.' || onRoad(x, y) || nearT(x, y) || trail.has(x + ',' + y) || has(x, y)) continue;
        n++; const k = 3 + Math.floor(Q() * 3);
        for (let j = 0, cx2 = x, cy2 = y; j < k && back.length + mid.length < 140; j++) {
          if (g[cy2]?.[cx2] === '.' && !onRoad(cx2, cy2) && !nearT(cx2, cy2) && !trail.has(cx2 + ',' + cy2) && !has(cx2, cy2) && cx2 > 1 && cy2 > 1 && cx2 < W - 2 && cy2 < H - 2) mid.push({ asset: Q() < 0.3 ? 'placeholder:garden_flower_lavender' : 'placeholder:wildflowers', x: cx2, y: cy2, w: 1, h: 1, standH: 0.5, zOffset: 0.01, showH: 0.5, solid: false });
          const d = Math.floor(Q() * 4); cx2 += [1, -1, 0, 0][d]; cy2 += [0, 0, 1, -1][d];
        }
      }
    }
  }
  if (C.look === 'kingsroad') { // 王道：ひらけた芝生。はしに町の木、道ぞいにときどき街灯（今の王道と同じ板）
    // 並木：左右の地図のさかい（A の東のはし・B の西のはし）に一列。2本の道のあいだの「車線」の代わり（サニー「並木が車線の代わり」12/6）
    const KR = krCol(id), mx = KR.mx, XR = krRowsAll(id, C), cross = (y) => (C.northGate && y <= 10) || XR.some((r) => y >= r - 1 && y <= r + 3), gap = (y) => (C.northGate && y <= 9) || XR.some((r) => y >= r && y <= r + 2);
    if (/-a[13]$/.test(id)) back.push({ asset: 'placeholder:town-wall', x: 0, y: 1, w: 1, h: H - 2, standH: 4.6, zOffset: 0.02, side: true, note: '西どなりはノルン（A1＝北東、A3＝南東）：ノルンの城壁（東門の外 A2 と同じ）。2026-12-06' });
    for (let y = 1; y < H - 1; y += 2) if (!gap(y)) { /* 並木はさかいのはしの列（A の東・B の西。となりの地図と同じ線） */ wall(mx, y); mid.push({ asset: 'placeholder:tree', x: mx, y, w: 1, h: 1, standH: 6, zOffset: 0.05 }); }
    // 道の両がわに、同じ間をあけて街灯（今の王道 A2 と同じ並べ方）
    for (let y = (C.northGate ? 6 : 3); y < H - 1; y += 4) if (!cross(y)) for (const x of [mx ? KR.x0 - 1 : KR.x1 + 1]) if (g[y][x] === '.') { wall(x, y); mid.push({ asset: 'placeholder:lamp', x, y, w: 1, h: 1, standH: 3.8, zOffset: 0.05 }); }
    if (!C.links.s) { /* 王道の南のはし：この先はまだ通れないので、道をふさぐ柵と立て札で行き止まりを描く（サニー「道っぽいものは全てつなげるか、それか行き止まりを描くか」12/6） */ for (let x = KR.x0; x <= KR.x1; x++) wall(x, H - 2); mid.push({ asset: 'placeholder:fence', x: KR.x0, y: H - 2, w: KR.x1 - KR.x0 + 1, h: 1, standH: 1.5, zOffset: 0.05, deadEnd: true }, { asset: 'placeholder:signpost', x: (mx ? KR.x0 - 1 : KR.x1 + 1), y: H - 3, w: 1, h: 1, standH: 2.6, zOffset: 0.05, deadEnd: true }); wall(mx ? KR.x0 - 1 : KR.x1 + 1, H - 3); }
    const edge = (x, y) => Math.min(x, y, W - 1 - x, H - 1 - y);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (back.length + mid.length >= 140) break;
      if (x === mx || g[y][x] !== '.' || onRoad(x, y) || nearT(x, y)) continue;
      const r = R(), e = edge(x, y);
      if (e <= 1 && r < 0.3) { wall(x, y); mid.push({ asset: 'placeholder:tree', x, y, w: 1, h: 1, standH: 6, zOffset: 0.05 }); }
      else if (e > 2 && r < 0.02 && Math.abs(x - mx) > 2) { wall(x, y); mid.push({ asset: 'placeholder:tree-small', x, y, w: 1, h: 1, standH: 3, zOffset: 0.05 }); }
    }
    /* 街灯のそば（道から見て街灯のむこう）に、ベンチと花壇をかわるがわる。芝生が広く空いていて、王の道らしい手入れが見えなかった（2026-12-06 自動改善） */
    { /* 芝生のなかの小さな休み場：ベンチと花壇をならべて3か所（道からひと間あけ、並木の列はさける。別の乱数なので木の並びは変わらない） */
      const Q = rnd(C.seed * 7 + 29), free = (x, y) => g[y]?.[x] === '.' && x !== mx && !onRoad(x, y) && !nearT(x, y) && !onRoad(x, y - 1) && !onRoad(x, y + 1) && !mid.some((i) => Math.abs(i.x - x) <= 1 && Math.abs(i.y - y) <= 1);
      for (let n = 0, t = 0; n < 3 && t < 300; t++) { const x = 2 + Math.floor(Q() * (W - 5)), y = 2 + Math.floor(Q() * (H - 4)); if (!free(x, y) || !free(x + 1, y) || onRoad(x - 1, y) || onRoad(x + 2, y)) continue; n++; wall(x, y); wall(x + 1, y); const b = { asset: 'placeholder:bench', w: 1, h: 1, standH: 1.2, zOffset: 0.02 }, f = { asset: 'placeholder:flowerbed', w: 1, h: 1, standH: 1.1, zOffset: 0.02 }; mid.push(n % 2 ? { ...b, x, y } : { ...f, x, y }, n % 2 ? { ...f, x: x + 1, y } : { ...b, x: x + 1, y }); }
    }
    { let k = 0; for (const it of [...mid]) if (it.asset === 'placeholder:lamp') { const x = it.x + (mx ? -1 : 1), y = it.y; if (g[y]?.[x] !== '.' || onRoad(x, y)) continue; wall(x, y); mid.push(k++ % 2 ? { asset: 'placeholder:flowerbed', x, y, w: 1, h: 1, standH: 1.1, zOffset: 0.02 } : { asset: 'placeholder:bench', x, y, w: 1, h: 1, standH: 1.2, zOffset: 0.02 }); } }
    for (let y = (C.northGate ? 8 : 5), k = 0; y < H - 2; y += 4) { const x = mx ? KR.x0 - 1 : KR.x1 + 1; if (cross(y) || g[y]?.[x] !== '.' || onRoad(x, y) && false) continue; wall(x, y); mid.push(k++ % 2 ? { asset: 'placeholder:flowerbed', x, y, w: 1, h: 1, standH: 1.1, zOffset: 0.02 } : { asset: 'placeholder:bench', x, y, w: 1, h: 1, standH: 1.2, zOffset: 0.02 }); }
  }
  for (const { x, y } of C.look ? [] : cells) {
    if (back.length + mid.length >= 140) break;
    const r = R(), front = roads.some((q) => x >= q.x && x < q.x + q.w && y >= q.y + q.h && y < q.y + q.h + 4);
    if (r < 0.45 && !front) { const s = Math.round((4.4 + R() * 1.4) * 10) / 10; wall(x, y); back.push({ asset: 'placeholder:pine', x, y, w: 1, h: 1, standH: s, zOffset: 0, showH: s }); }
    else if (r < 0.6) { const bush = R() < 0.65, s = bush ? 1 : 0.8; wall(x, y); mid.push({ asset: `placeholder:${bush ? 'bush' : 'rock'}`, x, y, w: 1, h: 1, standH: s, zOffset: 0.02, showH: s }); }
  }
  if (C.deco) { /* 手で足した飾り：南門の前が何もなかったので、門ぎわと道ばたに野の花、十字路に道しるべ（2026-12-06 自動改善） */ for (const [x, y] of C.deco.flowers || []) if (!mid.some((i) => i.x === x && i.y === y)) mid.push({ asset: 'placeholder:wildflowers', x, y, w: 1, h: 1, standH: 0.5, zOffset: 0.01, showH: 0.5, solid: false }); for (const [x, y] of C.deco.signs || []) { wall(x, y); mid.push({ asset: 'placeholder:signpost', x, y, w: 1, h: 1, standH: 2.4, zOffset: 0.05, showH: 2.4 }); } mid.sort((a, b) => a.y - b.y || a.x - b.x); }
  const first = Object.keys(C.links)[0];
  write({
    format: 'sternenring-next-map', version: 1, id, title: C.title, kind: 'exterior', status: 'provisional',
    provenance: (C.look === 'kingsroad' ? '2026-12-06 サニーのマップ案（王道 2列×5段）から' : C.look === 'meadow' ? '2026-12-06 サニーのマップ案（草原 3列×2段）から' : '2026-12-05 サニーのマップ案（森 3列×5段）から') + ' tools/gen-erde-grid.cjs で作った区画。木・道のくねり・落とし物の場所は仮。',
    width: W, height: H, tileSize: 32, legend: { '.': 'floor', '#': 'wall', D: 'door' },
    ground: { tileset: 'tiles.pipoya-town', fill: 'paving', wall: 'wall', rows: null },
    exits, spawns: { default: C.look === 'kingsroad' && (first === 'n' || first === 's') ? { ...ARRIVE[first], x: krCol(id).door + 1 } : ARRIVE[first] }, events, roads,
    collision: g.map((r) => r.join('')),
    stage: C.look === 'kingsroad' ? { camera: CAM, floor: 'cobble', townArt: { ...KR_ART, ground: { ...KR_ART.ground, square: 'tex_cobble_square.webp' } }, paved: roads.map(({ x, y, w, h, plaza }) => (plaza ? { x, y, w, h, plaza } : { x, y, w, h })), orbs: KR_ORBS, layers: [{ band: 'backdrop', items: [{ ...KR_BACK, w: W }] }, { band: 'back', items: back }, { band: 'mid', items: mid }, { band: 'actors', items: [] }, { band: 'front', items: [] }] } : { camera: CAM, floor: 'soil', townArt: C.look === 'meadow' ? MEADOW_ART : /^erde-[abc]1$/.test(id) ? FOREST_WALL_ART : C.gate ? { ...FOREST_ART, boards: { ...FOREST_ART.boards, 'book-nook': 'booknook_placeholder.webp' } } : FOREST_ART, paths, orbs: C.look === 'meadow' ? { count: 12, alpha: 0.5, color: [1, 0.95, 0.7], size: 0.7, note: '草原：日なたの粒（仮）' } : ORBS, layers: [{ band: 'backdrop', items: [{ ...backFor(id, C), w: W }, ...(C.look === 'meadow' ? nornWall(id, C) : topWall(id))] }, { band: 'back', items: back }, { band: 'mid', items: mid }, { band: 'actors', items: [] }, { band: 'front', items: [] }] },
    /* 王道を行き来する旅人を2人（名もない通行人の商人・婦人。町の外なので子ども・給仕は出さない。祭りの言葉は町の外に合わないので話しかけない飾り：旅人の言葉はシナリオ室に依頼。新しい9枚はだれも歩いておらず、王の道なのにさびしかった。2026-12-06 自動改善） */
    ...(C.look === 'kingsroad' ? { walkers: (() => { const KR = krCol(id), mobs = ['mob01', 'mob02'], k = C.seed % 2, ex = exits.flatMap((e) => Array.from({ length: e.span || 1 }, (_, i) => (e.dir === 'left' || e.dir === 'right' ? [e.x, e.y + i] : [e.x + i, e.y]))), far = (x, y) => g[y]?.[x] === '.' && ex.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) > 4), end = (x, y, d) => { while (!far(x, y) && y > 0 && y < H - 1) y += d; return y; }, top = end(KR.x0 + 2, C.northGate ? 7 : 4, 1), bot = end(KR.x1 - 2, C.links.s ? H - 5 : H - 4, -1); /* 出入口の4マス以内には立たせない（サニー 2026-11-25） */ return [{ id: id + '-w1', sprite: mobs[k], path: [[KR.x0 + 2, top], [KR.x0 + 2, end(KR.x0 + 2, bot, -1)]], speed: 0.7, wait: 2400, pages: ROAD_TALK }, { id: id + '-w2', sprite: mobs[(k + 1) % 2], pages: ROAD_TALK, path: [[KR.x1 - 2, bot], [KR.x1 - 2, end(KR.x1 - 2, top, 1)]], speed: 0.8 }].filter((w) => Math.abs(w.path[0][1] - w.path[1][1]) >= 3); /* 歩ける長さが3マスない時はその人を出さない */ })() } : {}),
    /* 草原の旅人：南門と十字路のあいだを行き来する名もない通行人（2026-12-10 から王道の旅人と同じく話せる：シナリオ室「町の外の旅人の言葉」life.walker.road。前は話しかけない飾り。門を出た所にだれもいなかった。2026-12-06 自動改善） */
    ...(C.walkers ? { walkers: C.walkers.map((w) => ({ ...w, pages: ROAD_TALK })) } : {}),
    ...(C.look === 'kingsroad' ? {} : { randomEncounters: FOREST_RE }), // 王道は敵が出ない（今の王道と同じ）
  });
}
for (const [id, C] of Object.entries(CELLS)) build(id, C);

// ---- 今ある地図へのつなぎ目 ----
{ // 南の通りの前の段（y 14〜16）の西のはしを、銀鹿亭前の通りの東のはしへ（サニー「写真のところが銀鹿亭に繋がる道にしたい」12/6。今までは行き止まり）
  const so = read('norn-south-street'), inn = read('norn-inn-street'), Y = 14;
  door(so, 'inn-street', 'w', Y, { map: 'norn-inn-street', exit: 'south-street', arrive: { x: inn.width - 2, y: Y + 1, dir: 'left' } });
  so.stage.paved = so.stage.paved.filter((p) => !p.inn); so.stage.paved.push({ x: 0, y: Y, w: 2, h: 3, inn: 1 });
  door(inn, 'south-street', 'e', Y, { map: 'norn-south-street', exit: 'inn-street', arrive: { x: 1, y: Y + 1, dir: 'right' } });
  inn.stage.paved = inn.stage.paved.filter((p) => !p.so); inn.stage.paved.push({ x: 34, y: 13, w: 10, h: 4, so: 1 });
  // 銀鹿亭前の右（東）は南門前（サニー「銀鹿亭の右側は南門前って言わなかった？」12/6）：銀鹿亭前の大通り（y 6〜8）の東のはしも、中央広場ではなく南の通りの西のはし（y 6〜8）へ。
  // 中央広場は銀鹿亭前ととなりあわない（3×3 の町で、銀鹿亭前は左下・中央広場はまん中）ので、広場の西南の出入口（銀鹿亭前へ）はふさぐ
  door(inn, 'east-street', 'e', 6, { map: 'norn-south-street', exit: 'inn-main', arrive: { x: 1, y: 6, dir: 'right' } });
  door(so, 'inn-main', 'w', 6, { map: 'norn-inn-street', exit: 'east-street', arrive: { x: inn.width - 2, y: 6, dir: 'left' } });
  so.stage.paved = so.stage.paved.filter((p) => !p.innMain); so.stage.paved.push({ x: 0, y: 6, w: 2, h: 3, innMain: 1 });
  const sq = read('norn-square'); sq.exits = sq.exits.filter((e) => e.id !== 'inn-street'); sq.collision = sq.collision.map((row, y) => (y >= 23 && y <= 25 ? '#' + (sq.innClosed ? row.slice(1) : '#' + row.slice(2)) : row));
  { // ふさいだ所は、見えない壁にならないよう、花壇と植木鉢を並べる（行き止まりとわかるように。2026-12-06）
    const mid = sq.stage.layers.find((l) => l.band === 'mid'); mid.items = mid.items.filter((i) => !i.innClosed);
    mid.items.push({ asset: 'placeholder:planter', x: 0.5, y: 23, w: 2, h: 1, standH: 1.4, zOffset: 0.02, innClosed: true }, { asset: 'placeholder:flowerbed', x: 0.5, y: 24, w: 2, h: 1, standH: 1.1, zOffset: 0.02, innClosed: true }, { asset: 'placeholder:planter', x: 0.5, y: 25, w: 2, h: 1, standH: 1.4, zOffset: 0.02, innClosed: true });
    sq.innClosed = true; }
  // ノルンの北東・南東の東のはしは城壁（となりは城壁の外の王道 A1・A3。サニー「ノルンの北東のマップの右なんかも壁になるはずだよねー」12/6）。地図の右はしに立てて町の中へ向ける（side: 'left'）
  for (const id of ['norn-ne', 'norn-se']) { const m = read(id), back = m.stage.layers.find((l) => l.band === 'back'); back.items = back.items.filter((i) => !i.eastWall); back.items.push({ asset: 'placeholder:town-wall', x: m.width - 1, y: 1, w: 1, h: m.height - 2, standH: 4.6, zOffset: 0.02, side: 'left', eastWall: true }); write(m); }
  // 西のはし（北西・銀鹿亭前）も、通りがはしまで来ているので城壁で行き止まりに（サニー「道っぽいものは全てつなげるか、それか行き止まりを描くか」12/6）
  for (const [id, x0] of [['norn-nw', 0], ['norn-inn-street', 1]]) { const m = read(id), back = m.stage.layers.find((l) => l.band === 'back'); back.items = back.items.filter((i) => !i.westWall); back.items.push({ asset: 'placeholder:town-wall', x: 0, y: 1, w: x0 + 1, h: m.height - 2, standH: 4.6, zOffset: 0.02, side: true, westWall: true }); write(m); }
  { // 南門前の東の通り（y15〜16）は南東へつなぐ（今まで東のはしで切れていた）
    const se = read('norn-se'); // so は上で読んだもの（下でまとめて書く）
    door(so, 'east-2', 'e', 14, { map: 'norn-se', exit: 'west-2', arrive: { x: 1, y: 9, dir: 'right' } }); so.stage.paved = so.stage.paved.filter((p) => !p.seLink); so.stage.paved.push({ x: 23, y: 14, w: 3, h: 3, seLink: 1 });
    door(se, 'west-2', 'w', 9, { map: 'norn-south-street', exit: 'east-2', arrive: { x: so.width - 2, y: 14, dir: 'left' } });
    write(se); }
  write(sq);
  write(so); write(inn);
}
{ // 今の王道（A2・東門の外）：北の大門は1段目（A1・B1）へ移し、北・東・南に出入口
  const m = read('norn-kingsroad');
  for (const L of m.stage.layers) if (L.items) L.items = L.items.filter((i) => !/great-gate|third-wall/.test(i.asset));
  m.events = m.events.filter((e) => !/^(kardia|gastel)-gate-|^kingsroad-south$/.test(e.id));
  m.collision = m.collision.map((row, y) => (y >= 1 && y <= 3 ? '#' + '.'.repeat(m.width - 2) + '#' : row)); // 壁のあった3段を、ひらけた芝生に
  // 道は東のはし寄り（x 30〜38）をまっすぐ南北に（A1・A3 とそろえる）。東門からの道（x 0〜13）は、その道へ横につなぐ。前の版のまん中の大通り（x 13〜25）と、そこに並んでいた街灯・東の木はのける
  m.collision = m.collision.map((row, y) => (y === 0 || y === m.height - 1 ? row.replace(/D/g, '#') : row));
  { const old = (i) => (/placeholder:lamp$/.test(i.asset) && (i.x === 12 || i.x === 26)) || (/placeholder:tree$/.test(i.asset) && i.x >= 29 && !i.krRow);
    const clear = new Set(); for (const L of m.stage.layers) for (const i of L.items || []) if (old(i) && !i.krLamp) clear.add(i.x + ',' + i.y);
    for (const L of m.stage.layers) if (L.items) L.items = L.items.filter((i) => !(old(i) && !i.krLamp) && !i.krLamp);
    m.collision = m.collision.map((row, y) => row.split('').map((c, x) => (clear.has(x + ',' + y) ? '.' : c)).join(''));
    const mid = m.stage.layers.find((l) => l.band === 'mid').items, lamps = [];
    for (let y = 3; y < m.height - 1; y += 4) if (y < 4 || y > 8) { mid.push({ asset: 'placeholder:lamp', x: 29, y, w: 1, h: 1, standH: 3.8, zOffset: 0.05, krLamp: true }); lamps.push(y); }
    m.collision = m.collision.map((row, y) => (lamps.includes(y) ? row.slice(0, 29) + '#' + row.slice(30) : row)); }
  door(m, 'north', 'n', 33, { map: 'norn-kingsroad-a1', exit: 'south', arrive: { x: 34, y: H - 2, dir: 'up' } });
  door(m, 'south', 's', 33, { map: 'norn-kingsroad-a3', exit: 'north', arrive: { x: 34, y: 1, dir: 'down' } });
  door(m, 'east', 'e', 5, { map: 'norn-kingsroad-b2', exit: 'west', arrive: ARRIVE.w });
  door(m, 'east-2', 'e', 15, { map: 'norn-kingsroad-b2', exit: 'west-2', arrive: { x: 1, y: 17, dir: 'right' } }); // 右の王道（B2）への2つ目の口（東門からの道の正面）
  { for (const L of m.stage.layers) L.items = L.items.filter((i) => !i.krRow && !i.farWall); /* 前の版を消してから（消したあとの配列に足す） */
    const mid = m.stage.layers.find((l) => l.band === 'mid').items, bd = m.stage.layers.find((l) => l.band === 'backdrop').items; // 東のはしに並木（B の西のはしの並木と向かいあう）、奥に遠くの第三城壁
    if (m.krRow) { m.collision = m.collision.map((row, y) => (m.krRow.includes(y) && row[m.width - 2] === '#' ? row.slice(0, m.width - 2) + '.' + row.slice(m.width - 1) : row)); delete m.krRow; }
    for (let y = 1; y < m.height - 1; y += 2) if ((y < 4 || y > 8) && (y < 15 || y > 17)) mid.push({ asset: 'placeholder:tree', x: m.width - 1, y, w: 1, h: 1, standH: 6, zOffset: 0.05, krRow: true }); // 並木は東のはし（B の西のはしと同じ線）に1列
    }
  m.stage.paved = (m.stage.paved || []).filter((p) => !p.kr && !(p.x === 13 && p.y === 0 && p.w === 13) && !(p.x === 1 && p.y === 4 && p.w === 38)); /* 前の版の横の道（ノルンの城壁へ突き当たっていた）ものける */ m.stage.paved.push({ x: 30, y: 0, w: 9, h: m.height, kr: 1 }, { x: 13, y: 14, w: 17, h: 5, kr: 1 }, { x: 30, y: 5, w: 10, h: 3, kr: 1 }, { x: 30, y: 15, w: 10, h: 3, kr: 1 }, { x: 5, y: 11, w: 9, h: 11, kr: 1, plaza: true }); // 最後はノルン東門の前の広場（わだち無し。サニー「門の前は基本広く広場に」12/6）
  m.stage.townArt.ground.square = 'tex_cobble_square.webp';
  { /* 通行人（kr-a〜c）は、前の版のまん中の大通りの上を歩いていた。今の王道（東のはし寄りの道）の上を歩かせる */ const R = { 'kr-a': [[32, 6], [32, 25]], 'kr-b': [[34, 25], [34, 6]], 'kr-c': [[31, 22], [31, 9]] }; /* 出入口から5マス以上はなす */ for (const w of m.walkers || []) { delete w.route; if (R[w.id]) w.path = R[w.id]; } }
  { /* 王道の西の芝生（前の版のまん中の大通りをのけたあと、何も無かった）：ほかの王道の地図のように、木・低い木・花壇をまばらに（道・出入口・人のまわりはあける。2026-12-06） */
    const mid = m.stage.layers.find((l) => l.band === 'mid');
    if (m.lawnWalls) { m.collision = m.collision.map((row, y) => row.split('').map((c, x) => (m.lawnWalls.includes(x + ',' + y) ? '.' : c)).join('')); delete m.lawnWalls; }
    mid.items = mid.items.filter((i) => !i.krLawn);
    const P = m.stage.paved, onP = (x, y) => P.some((p) => x >= p.x - 1 && x < p.x + p.w + 1 && y >= p.y - 1 && y < p.y + p.h + 1);
    const keep = [...(m.npcs || []), ...(m.events || [])].map((q) => [q.x, q.y]), near = (x, y) => keep.some(([a, b]) => Math.abs(a - x) <= 2 && Math.abs(b - y) <= 2);
    const walls = [], C = m.collision.map((r) => r.split(''));
    for (let y = 2; y < m.height - 2; y++) for (let x = 3; x < 28; x++) {
      if (C[y][x] !== '.' || onP(x, y) || near(x, y)) continue;
      const h = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 37, kind = h === 0 ? ['tree', 6] : h === 11 ? ['tree-small', 3] : h === 23 ? ['flowerbed', 1.1] : null; if (!kind) continue;
      mid.items.push({ asset: 'placeholder:' + kind[0], x, y, w: 1, h: 1, standH: kind[1], zOffset: 0.05, krLawn: true }); C[y][x] = '#'; walls.push(x + ',' + y);
    }
    m.collision = C.map((r) => r.join('')); m.lawnWalls = walls; }
  write(m);
}
{ // ノルンの南門（門の塔のあいだ x 11〜13）を、草原へ開ける（キュー775-4。今までは「門の先は未定」で出られなかった）
  const m = read('norn-south-street'), x0 = 11, Y = m.height - 1;
  m.collision = m.collision.map((row, y) => (y === Y ? row.slice(0, x0) + 'DDD' + row.slice(x0 + 3) : y === Y - 1 ? row.slice(0, x0) + '...' + row.slice(x0 + 3) : row));
  m.exits = m.exits.filter((e) => e.id !== 'south-gate');
  m.exits.push({ id: 'south-gate', x: x0, y: Y, span: 3, dir: 'down', effect: 'emerge', to: { map: 'meadow-c', exit: 'north', arrive: ARRIVE.n } });
  write(m);
}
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
  for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]]; const x = Math.max(0, Math.min(a[0], b[0]) - 1), y = Math.max(0, Math.min(a[1], b[1]) - 1); m.roads.push({ x, y, w: Math.min(m.width - x, Math.abs(a[0] - b[0]) + w), h: Math.min(m.height - y, Math.abs(a[1] - b[1]) + w), src: key }); }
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
{ // 1章ブックヌック：深い森の迷路（サニー「1章ブックヌックってところがダンジョンになっていて、ボスがそこにいる」12/5・「ダンジョンは深い森的なダンジョン」12/6）。
  // 通路3マス・木の壁の迷路（tools/gen-maze-maps.cjs の森と同じ作り方）。南のはしから入り、いちばん奥（北）の空き地で男に追いつく
  const id = 'erde-bn1', { W: BW, H: BH } = BN, R = rnd(5121), CW = 9, CH = 7, S = 4;
  const g = Array.from({ length: BH }, () => Array(BW).fill('#'));
  const cell = (cx, cy) => ({ x: 1 + cx * S, y: 1 + cy * S });
  const open = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (j > 0 && i > 0 && j < BH - 1 && i < BW - 1) g[j][i] = '.'; };
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) { const p = cell(cx, cy); open(p.x, p.y, 3, 3); }
  const seen = new Set(['4,6']), st = [[4, 6]];
  const knock = (cx, cy, nx, ny) => { const p = cell(cx, cy); if (nx > cx) open(p.x + 3, p.y, 1, 3); else if (nx < cx) open(p.x - 1, p.y, 1, 3); else if (ny > cy) open(p.x, p.y + 3, 3, 1); else open(p.x, p.y - 1, 3, 1); };
  while (st.length) { const [cx, cy] = st[st.length - 1]; const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < CW && y < CH && !seen.has(x + ',' + y)); if (!nb.length) { st.pop(); continue; } const [nx, ny] = nb[Math.floor(R() * nb.length)]; knock(cx, cy, nx, ny); seen.add(nx + ',' + ny); st.push([nx, ny]); }
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) { if (R() < 0.1 && cx + 1 < CW) knock(cx, cy, cx + 1, cy); if (R() < 0.1 && cy + 1 < CH) knock(cx, cy, cx, cy + 1); }
  // 奥の空き地（男に追いつく所）：北のまん中。入るのは下の口だけ（横から入って追いつく所を通りこさないよう、両わきは木で閉じる）
  open(13, 1, 11, 6); for (let y = 1; y <= 7; y++) { g[y][12] = '#'; g[y][24] = '#'; } open(17, 7, 3, 2);
  for (let x = 13; x <= 23; x++) if (x < 17 || x > 19) g[7][x] = '#';
  // 入口の部屋から奥へは、右上の細い通路（x21〜23）だけにする（そこに通せんぼの魔獣。2026-12-06 サニー「いのししは入った瞬間いるのはなんか変」：前は入口の口に立っていた）。
  // 左の2本のうち x9〜11 をふさぐ（左はしの x5〜7 は左の行き止まりへ行くだけで、奥へは通じない）
  for (let x = 9; x <= 11; x++) g[24][x] = '#';
  // 入口（南のはしのまん中）
  open(BN.door - 1, BH - 5, 5, 4); for (let k = 0; k < 3; k++) g[BH - 1][BN.door + k] = 'D';
  const dist = (sx, sy) => { const d = Array.from({ length: BH }, () => Array(BW).fill(-1)), q = [[sx, sy]]; d[sy][sx] = 0; while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= BW || ny >= BH || d[ny][nx] >= 0 || g[ny][nx] === '#') continue; d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); } } return d; };
  const d = dist(BN.door + 1, BH - 2);
  for (let y = 1; y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) if (g[y][x] === '.' && d[y][x] < 0) g[y][x] = '#';
  if (d[3][18] < 0) throw new Error('1章ブックヌック：奥の空き地へ行けない');
  // 小道の絵：入口から奥の空き地への正しい道（曲がり角だけ）。この上は敵が出ない
  const dd = dist(18, 3), pts = []; { let x = BN.door + 1, y = BH - 1, px = 0, py = 0; pts.push([x + 0.5, y + 0.5]); y--; while (!(x === 18 && y === 3)) { let best = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = dd[y + dy]?.[x + dx]; if (v >= 0 && v < dd[y][x]) { best = [dx, dy]; if (dx === px && dy === py) break; } } if (!best) break; if (best[0] !== px || best[1] !== py) pts.push([x + 0.5, y + 0.5]); [px, py] = best; x += best[0]; y += best[1]; } pts.push([18.5, 3.5]); }
  const roads = [{ x: 13, y: 1, w: 11, h: 7 }, { x: BN.door - 1, y: BH - 5, w: 5, h: 5 }, ...pts.slice(1).map((q, i) => { const o = pts[i], x0 = Math.floor(Math.min(o[0], q[0]) - 1), y0 = Math.floor(Math.min(o[1], q[1]) - 1); const x = Math.max(0, x0), y = Math.max(0, y0); return { x, y, w: Math.min(BW - x, Math.ceil(Math.abs(o[0] - q[0])) + 3), h: Math.min(BH - y, Math.ceil(Math.abs(o[1] - q[1])) + 3) }; })];
  // 木の壁：横に続く壁は背の高い木を3マスおき、縦は少し低い木を3.5マスおき（迷路の森と同じ）。深い森らしく、ふつうの森より背を高く
  const used = Array.from({ length: BH }, () => Array(BW).fill(false)), rects = [], inside = (x, y) => x > 0 && y > 0 && x < BW - 1 && y < BH - 1;
  const wl = (x, y) => inside(x, y) && g[y][x] === '#' && !used[y][x];
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { if (!wl(x, y)) continue; let w = 1; while (wl(x + w, y)) w++; if (w >= 2) { for (let i = 0; i < w; i++) used[y][x + i] = true; rects.push({ x, y, w, h: 1 }); } }
  for (let x = 0; x < BW; x++) for (let y = 0; y < BH; y++) { if (!wl(x, y)) continue; let h = 1; while (wl(x, y + h)) h++; for (let j = 0; j < h; j++) used[y + j][x] = true; rects.push({ x, y, w: 1, h }); }
  const back = [], tree = (x, y, sh) => back.push({ asset: 'placeholder:pine', x: x - 0.5, y, w: 1, h: 1, showH: sh, standH: sh, maze: true, flat: true });
  for (const r of rects) { if (r.h === 1) { const n = Math.max(1, Math.round(r.w / 1.8)); for (let k = 0; k < n; k++) tree(r.x + (k + 0.5) * r.w / n, r.y, Math.round((3.4 + R() * 1.0) * 10) / 10); } else { const n = Math.max(1, Math.round(r.h / 2)); for (let k = 0; k < n; k++) tree(r.x + 0.5, r.y + Math.floor((k + 0.5) * r.h / n), Math.round((3.0 + R() * 0.8) * 10) / 10); } } // 木は低めに（サニー「ブックヌック見づらい」12/6：背の高い木で道も迷路も見えなかった）
  // 落とし物：入口から遠い行き止まりへ（3つ）
  const d2 = dist(BN.door + 1, BH - 2), ends = [];
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) { const p = cell(cx, cy), mx = p.x + 1, my = p.y + 1; if (g[my][mx] !== '.' || (mx >= 12 && mx <= 24 && my <= 7)) continue; let walls = 0; if (g[my][p.x - 1] === '#') walls++; if (g[my][p.x + 3] === '#') walls++; if (g[p.y - 1][mx] === '#') walls++; if (g[p.y + 3]?.[mx] === '#') walls++; if (walls >= 3 && d2[my][mx] > 0) ends.push({ x: mx, y: my, d: d2[my][mx] }); }
  ends.sort((a, b) => b.d - a.d); const pick = []; for (const e of ends) if (pick.length < 3 && pick.every((p) => Math.abs(p.x - e.x) + Math.abs(p.y - e.y) > 10)) pick.push(e);
  const events = pick.map((e, i) => { const kind = ['fo-ne', 'fo-sw', 'fo-se'][i], eid = `sparkle-${id}-${e.x}-${e.y}`, flag = `sparkle.${id}.${e.x}-${e.y}`; return { id: eid, x: e.x, y: e.y, trigger: 'examine', sparkle: { flag }, status: 'provisional', pages: [{ when: { flags: { [flag]: true } }, dialogue: 'sparkle.empty' }, { dialogue: `sparkle.${kind}`, set: { flags: { [flag]: true } }, give: TREASURE[kind] }] }; });
  // 男に追いつく所：奥の空き地の口（ここを通らないと空き地に入れない）。物語の旗・会話・戦いはそのまま
  let ev = null; for (const src of ['erde-deep', id]) { try { const s2 = read(src); const k = s2.events.findIndex((e) => e.id === 'story-erde-catch'); if (k >= 0) { ev = s2.events[k]; if (src !== id) { s2.events.splice(k, 1); write(s2); } break; } } catch (e) {} }
  if (ev) events.push({ ...ev, x: 18, y: 7, rx: 1, ry: 0, note: '第1章 v02「5 追いつく」と決戦。2026-12-05 マップ組み直しで森の奥から1章ブックヌック（深い森）の奥の空き地の口へ（tools/gen-erde-grid.cjs）' });
  write({
    format: 'sternenring-next-map', version: 1, id, title: '1章ブックヌック', kind: 'interior', status: 'provisional',
    provenance: '2026-12-05〜06 サニーのマップ案「1章ブックヌック（ダンジョン）、ボスはそこにいる」「深い森的なダンジョン」から tools/gen-erde-grid.cjs で作った深い森の迷路。形・木の高さ・落とし物の場所は仮。',
    width: BW, height: BH, tileSize: 32, legend: { '.': 'floor', '#': 'wall', D: 'door' },
    ground: { tileset: 'tiles.pipoya-town', fill: 'paving', wall: 'wall', rows: null },
    exits: [{ id: 'front-gate', x: BN.door, y: BH - 1, span: 3, dir: 'down', effect: 'nook-out', to: { map: 'erde-c3', exit: 'bn-gate', arrive: { x: 30, y: 4, dir: 'down' } } }],
    spawns: { default: { x: BN.door + 1, y: BH - 2, dir: 'up' } }, events, roads,
    // 奥の空き地にエルゼ（男に連れられている）。物語の言葉が、その場のちびキャラの吹き出しになる（キュー775-7、2026-12-06）。町へもどって結末を見たら消える。男・騎士は固有のちび絵が無いので、まだ窓（美術室へ依頼）
    npcs: [{ id: 'story-helper', sprite: 'mob04', tone: '#5a6a4a', x: 19, y: 4, dir: 'right', status: 'provisional', turn: false, hideWhen: { flags: { 'story.norn.ended': true } }, showWhen: { flags: { 'story.erde.deep': true, 'story.erde.won': false } }, note: 'エルゼ（1章ブックヌックの奥の空き地）' }, { id: 'story-man', sprite: 'mob03', tone: '#3e3430', x: 20, y: 4, dir: 'left', status: 'provisional', turn: false, showWhen: { flags: { 'story.erde.deep': true, 'story.erde.won': false } }, note: 'エルゼを連れた男（強盗。名前なし。第1章 v07 CH1-04E・05A。見つける前だけ立つ。絵は仮）' }],
    collision: g.map((r) => r.join('')),
    // 中はブックヌック（箱の内側をのぞきこむ）：床は森の土、まわりの壁と天井は森の奥の絵（2026-12-06 サニー「ヌックな感じが全然ない」）
    stage: { look: 'forest', floor: 'soil', camera: { pitchDeg: 10, fovDeg: 90, distance: 3, follow: 'player' }, ceiling: 9, textures: { note: '1章ブックヌック：森の箱（仮。床＝森の土、壁・天井＝エルデの奥の背景の絵）', base: 'assets/', floor: 'forest/forest_soil.webp', wall: 'backdrops/erde_night_v01.jpg', ceiling: 'backdrops/erde_night_v01.jpg' }, townArt: FOREST_ART, paths: [{ pts, w: 2.2 }], orbs: { count: 34, alpha: 0.7, color: [0.78, 1, 0.35], size: 0.8, trail: pts.map(([x, y]) => [x, y]), trailCount: 20, trailNote: 'はじめの20は道しるべ：正しい道の上をゆっくり奥へ流れるホタル（迷路の道しるべ。2026-12-06）', note: '深い森：ホタルのような黄緑の光の粒（2026-12-06 サニー「少なくするんじゃなくて色を変えるとか」）' }, layers: [{ band: 'backdrop', items: [] }, { band: 'back', items: back }, { band: 'mid', items: [] }, { band: 'actors', items: [] }, { band: 'front', items: [] }] },
    randomEncounters: FOREST_RE, battlePlace: 'forest',
  });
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
  { const kb = (a.match(/"norn-kingsroad": "([^"]+)"/) || [])[1]; if (kb) for (const id of ids.filter((i) => i.startsWith('norn-kingsroad-'))) a = a.replace(new RegExp('("' + id + '": )"[^"]+"'), '$1"' + kb + '"'); }
  if (w !== wtxt) fs.writeFileSync(wp, w); if (a !== atxt) fs.writeFileSync(ap, a);
}
