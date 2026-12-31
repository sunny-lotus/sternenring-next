// 洞窟のダンジョン（ためし）の地図を作る。間取りは tools/rooms/cave-plan.mjs。使い方：node tools/gen-cave-maps.mjs（つづけて tools/build-maps-all.mjs）
// 言葉は仮（シナリオ室へ依頼ずみ：制作共有/production/claude/依頼_洞窟のダンジョン_シナリオ室.md）。場所・名前は決まっていない。
import { readFileSync, writeFileSync } from 'node:fs';
import { ROOMS, hAt, camOf, WON } from './rooms/cave-plan.mjs';
import { saveBook } from './dungeon-book-data.mjs';
const at = (p) => new URL('../' + p, import.meta.url), read = (p) => JSON.parse(readFileSync(at(p), 'utf8')), save = (p, o) => writeFileSync(at(p), JSON.stringify(o, null, 2) + '\n');
for (const [key, r] of Object.entries(ROOMS)) {
  const front = key === 'front', img = (s) => `assets/rooms/cave_${key}${s}`, doorAt = {}; r.rows.forEach((s, y) => [...s].forEach((c, x) => { if (r.doors[c]) doorAt[c] = [x, y]; }));
  const exits = Object.entries(r.doors).map(([c, d]) => { const [k, id] = d.to, dest = Object.values(ROOMS[k].doors).find((q) => q.id === id), [x, y, dir] = dest.at; return { id: d.id, x: doorAt[c][0], y: doorAt[c][1], dir: d.dir, effect: 'room', to: { map: ROOMS[k].id, exit: id, arrive: { x, y, dir } } }; });
  // 前庭：いつもの頁の上。洞窟の口のそばに、本が置いてある。本にふれると開く。守り手に勝ったあとは、奥の間へも入れる
  if (front) {
    for (const e of exits) e.confirm = [{ when: { flags: { [WON]: true } }, book: 'cave', ways: [{ id: 'book', label: '入る' }, { id: 'book-end', label: '奥の間から入る' }] }, { book: 'cave', ways: [{ id: 'book', label: '入る' }] }];
    const base = read('data/maps/erde-c3.json'), at0 = (x, y) => r.rows[y]?.[x] ?? '#', free = (x, y) => at0(x, y) !== '#'; let sd = 77; const R = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
    const board = (asset, x, y, w, h, standH, zOffset = 0.03) => ({ asset: 'placeholder:' + asset, x, y, w, h, standH, showH: standH, zOffset }), back = [board('cave-mouth', 13, 3, 7, 2, 4.4, 0.05), board('dungeon-book', 10, 5, 4, 2, 3.6, 0.1)], mid = [];
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { if (free(x, y) || (x > 11 && x < 21 && y < 6) || (Math.abs(x - 11.5) < 2.5 && y > 3 && y < 7)) continue; const edge = free(x, y + 1) || free(x, y - 1) || free(x + 1, y) || free(x - 1, y); if (y > 12) { if (edge && R() < .6) mid.push(board(R() < .4 ? 'rock' : 'bush', x, y, 1, 1, .7 + R() * .3)); } else if (R() < (edge ? .75 : .5)) back.push(board('pine', x, y, 1, 1, 4.2 + R() * 1.4)); }
    for (const [x, y, k, h] of [[14, 6, 'bush', .7], [20, 7, 'rock', .9], [4, 7, 'mossy-stump', 1.2], [18, 6, 'bush', .8]]) mid.push(board(k, x, y, k === 'mossy-stump' ? 2 : 1, 1, h));
    const { boards, ...art } = base.stage.townArt;
    save(`data/maps/${r.id}.json`, { format: 'sternenring-next-map', version: 1, id: r.id, title: r.title, kind: 'exterior', status: 'provisional', provenance: '2026-12-31 サニー「ダンジョンに入るまでは、いつもの頁の上です。ページを歩いていると、本があり」。tools/gen-cave-maps.mjs が作るためしの区画。場所は決まっていない。',
      width: r.w, height: r.h, tileSize: 32, legend: base.legend, collision: r.rows.map((s) => [...s].map((c) => c === '#' ? '#' : r.doors[c] ? 'D' : '.').join('')), ground: base.ground, exits, spawns: { default: { x: r.spawn[0], y: r.spawn[1], dir: r.spawn[2] } }, events: [],
      stage: { camera: base.stage.camera, floor: base.stage.floor, townArt: { ...art, boards: { ...boards, 'dungeon-book': 'book_cave.webp', 'cave-mouth': 'cave_mouth.webp' } }, paths: [{ pts: [[3.5, 10.5], [8.5, 10.3], [12, 8.8], [12, 7]], w: 2.2 }, { pts: [[12, 8.8], [15, 8], [16.5, 5.5]], w: 1.8 }], orbs: base.stage.orbs,
        layers: [{ band: 'backdrop', items: base.stage.layers.find((l) => l.band === 'backdrop').items.map((i) => ({ ...i, w: r.w })) }, { band: 'back', items: back }, { band: 'mid', items: mid }, { band: 'actors', items: [] }, { band: 'front', items: [] }] } });
    continue;
  }
  const gates = [], p = r.pool, runs = (id, ok, open) => { let n = 0; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { if (!ok(x, y)) continue; let w = 1; while (ok(x + w, y)) w++; gates.push({ id: id + (n++ ? '-' + n : ''), x, y, w, h: 1, open: { flags: open } }); x += w; } };
  if (p) { runs('dry', (x, y) => x >= p.x0 && x < p.x1 && y >= p.z0 && y < p.z1 && hAt(r, x, y) !== null && hAt(r, x, y) < p.h, { [p.dryFlag]: p.dry });
    if (r.raft) { const q = r.raft; runs('raft', (x, y) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.d, { [p.dryFlag]: !p.dry }); } }
  if (key === 'r5') runs('shut', (x, y) => r.doors[r.rows[y][x]]?.id === 'up', { [ROOMS.r3.pool.dryFlag]: false }); // 上の水路に水がある間は、もどれない
  const events = []; const W = r.wheel;
  if (W) events.push({ id: `cave-wheel-${key}`, x: W.x, y: W.y, trigger: 'examine', status: 'provisional', pages: [{ when: { flags: { [W.flag]: true } }, quiet: true, se: ['sfx.story.crash'], set: { flags: { [W.flag]: false } } }, { quiet: true, se: ['sfx.story.crash'], set: { flags: { [W.flag]: true } } }] });
  if (r.treasure) events.push({ id: 'cave-chest', x: r.treasure[0], y: r.treasure[1], trigger: 'examine', status: 'provisional', sparkle: { flag: 'test.cave.chest' }, pages: [{ when: { flags: { 'test.cave.chest': true } }, dialogue: 'sparkle.empty' }, { dialogue: null, set: { flags: { 'test.cave.chest': true } }, give: { items: { 霊水: 2 }, mats: { 光る苔: 2 } } }] });
  const f = r.foe, L = f && f.look, done = f && (f.win || `test.cave.${f.id}`);
  const hs = r.rows.map((s, y) => [...s].map((c, x) => hAt(r, x, y) ?? Math.max(0, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => hAt(r, x + i, y + j) ?? 0))).join('')), pic = p ? (p.dry ? ['_wet', '_dry'] : ['_dry', '_wet']) : [''];
  const painted = { night: img(pic[0] + '.webp'), depth: img(pic[0] + '_depth.png') };
  if (p) painted.states = [{ gate: p.dry ? 'dry' : 'raft', night: img(pic[1] + '.webp'), depth: img(pic[1] + '_depth.png') }];
  if (W) painted.wheel = [W.x + .5, W.h * .7 + 1.2, W.y + .7, .74]; // まん中の x・高さ・z と、輪の外がわの半径
  save(`data/maps/${r.id}.json`, { format: 'sternenring-next-map', version: 1, id: r.id, title: r.title, kind: 'interior', battlePlace: 'dungeon', status: 'provisional',
    provenance: '2026-12-31 サニー「ダンジョンは１枚絵の形式で」「影渡りだけでない謎解きに」「何層かあるイメージ」「洞窟のそばに洞窟ダンジョン本」。tools/gen-cave-maps.mjs が作るためしの区画。場所・名前・物語は決まっていない。',
    width: r.w, height: r.h, tileSize: 32, legend: { '.': 'floor', '#': 'wall', D: 'door' }, collision: r.rows.map((s) => [...s].map((c) => c === '#' ? '#' : r.doors[c] ? 'D' : '.').join('')), heights: hs, ground: { tileset: 'tiles.pipoya-town', fill: 'floor', wall: 'wall', rows: null },
    exits, spawns: { default: { x: r.spawn[0], y: r.spawn[1], dir: r.spawn[2] } }, events, ...(gates.length ? { gates } : {}),
    ...(f ? { encounters: Array.from({ length: 1 }, () => ({ id: f.id, x: f.x, y: f.y, w: f.w, battle: f.battle, symbol: f.symbol.map((s) => `battle/img/enemies/${s}.png`), win: { [done]: true }, goneWhen: { flags: { [done]: true } } })) } : {}),
    stage: { look: 'dungeon', camera: { pitchDeg: 10, fovDeg: 90, distance: 3, follow: 'center-if-fits' }, orbs: { count: 0 }, painted: { only: true, ...painted, view: { ...camOf(r, r.cam), zoom: r.zoom ?? 1 } },
      layers: ['backdrop', 'back', 'mid', 'actors', 'front'].map((band) => ({ band, items: band === 'mid' && f ? [{ asset: 'placeholder:monster', x: L[0], y: L[1], w: L[2], h: L[3], standH: L[4], zOffset: .05, encounter: f.id }] : [] })) } });
}
const ids = Object.values(ROOMS).map((r) => r.id), world = read('data/world.json'); for (const id of ids) if (!world.maps.includes(id)) world.maps.splice(world.maps.indexOf('test-mystery') + 1, 0, id); save('data/world.json', world);
const audio = read('data/audio.json'); for (const id of ids) { audio.bgmByMap[id] = audio.bgmByMap['test-dungeon']; if (id !== ROOMS.front.id) audio.ambienceByMap[id] = 'stream'; } save('data/audio.json', audio);
saveBook('cave', { title: '洞窟（ためし）', picture: 'assets/rooms/cave_r1_wet.webp', lines: [{ text: '水に隠れた足場が、どこかにあるかもしれない。', source: 'シナリオ室 本の手記と森の言葉_v01（だれの手記かは未決）' }, { text: '見える道だけで、行き止まりと決めないこと。', source: 'シナリオ室 本の手記と森の言葉_v01（だれの手記かは未決）' }], at: { r1: [60, 40], r2: [165, 40], r3: [110, 110], r4: [225, 110], r5: [150, 178] } }, ROOMS);
console.log('洞窟の地図', ids.length, '枚');
