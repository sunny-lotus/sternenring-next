// 洞窟のダンジョン（ためし）の地図を作る。間取りは tools/rooms/cave-plan.mjs。使い方：node tools/gen-cave-maps.mjs（つづけて tools/build-maps-all.mjs）
// 言葉は仮（シナリオ室へ依頼ずみ：制作共有/production/claude/依頼_洞窟のダンジョン_シナリオ室.md）。場所・名前は決まっていない。
import { readFileSync, writeFileSync } from 'node:fs';
import { ROOMS, hAt, camOf, WON } from './rooms/cave-plan.mjs';
const at = (p) => new URL('../' + p, import.meta.url), read = (p) => JSON.parse(readFileSync(at(p), 'utf8')), save = (p, o) => writeFileSync(at(p), JSON.stringify(o, null, 2) + '\n');
for (const [key, r] of Object.entries(ROOMS)) {
  const front = key === 'front', img = (s) => `assets/rooms/cave_${key}${s}`, doorAt = {}; r.rows.forEach((s, y) => [...s].forEach((c, x) => { if (r.doors[c]) doorAt[c] = [x, y]; }));
  const exits = Object.entries(r.doors).map(([c, d]) => { const [k, id] = d.to, dest = Object.values(ROOMS[k].doors).find((q) => q.id === id), [x, y, dir] = dest.at; return { id: d.id, x: doorAt[c][0], y: doorAt[c][1], dir: d.dir, effect: front ? 'nook-in' : k === 'front' ? 'nook-out' : 'nook-in', to: { map: ROOMS[k].id, exit: id, arrive: { x, y, dir } } }; });
  // 本は、どちらの頁にふれても「入る／やめておく」。守り手に勝ったあとは、奥の間へも入れる
  if (front) for (const e of exits) e.confirm = [{ when: { flags: { [WON]: true } }, dialogue: e.id === 'book' ? 'cave.book' : 'cave.book.deep' }, { dialogue: 'cave.book', as: 'book' }];
  const gates = [], p = r.pool, runs = (id, ok, open) => { let n = 0; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { if (!ok(x, y)) continue; let w = 1; while (ok(x + w, y)) w++; gates.push({ id: id + (n++ ? '-' + n : ''), x, y, w, h: 1, open: { flags: open } }); x += w; } };
  if (p) { runs('dry', (x, y) => x >= p.x0 && x < p.x1 && y >= p.z0 && y < p.z1 && hAt(r, x, y) !== null && hAt(r, x, y) < p.h, { [p.dryFlag]: p.dry });
    if (r.raft) { const q = r.raft; runs('raft', (x, y) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.d, { [p.dryFlag]: !p.dry }); } }
  if (key === 'r5') runs('shut', (x, y) => r.doors[r.rows[y][x]]?.id === 'up', { [ROOMS.r3.pool.dryFlag]: false }); // 上の水路に水がある間は、もどれない
  const events = []; const W = r.wheel;
  if (W) events.push({ id: `cave-wheel-${key}`, x: W.x, y: W.y, trigger: 'examine', status: 'provisional', pages: [{ when: { flags: { [W.flag]: true } }, quiet: true, se: ['sfx.story.crash'], set: { flags: { [W.flag]: false } } }, { quiet: true, se: ['sfx.story.crash'], set: { flags: { [W.flag]: true } } }] });
  if (r.treasure) events.push({ id: 'cave-chest', x: r.treasure[0], y: r.treasure[1], trigger: 'examine', status: 'provisional', sparkle: { flag: 'test.cave.chest' }, pages: [{ when: { flags: { 'test.cave.chest': true } }, dialogue: 'sparkle.empty' }, { dialogue: null, set: { flags: { 'test.cave.chest': true } }, give: { items: { 霊水: 2 }, mats: { 光る苔: 2 } } }] });
  const f = r.foe, L = f && f.look, done = f && (f.win || `test.cave.${f.id}`);
  const hs = r.rows.map((s, y) => [...s].map((c, x) => hAt(r, x, y) ?? Math.max(0, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => hAt(r, x + i, y + j) ?? 0))).join('')), pic = p ? (p.dry ? ['_wet', '_dry'] : ['_dry', '_wet']) : [''];
  const painted = front ? { day: img('_day.webp'), night: img('_night.webp'), depth: img('_day_depth.png') } : { night: img(pic[0] + '.webp'), depth: img(pic[0] + '_depth.png') };
  if (p) painted.states = [{ gate: p.dry ? 'dry' : 'raft', night: img(pic[1] + '.webp'), depth: img(pic[1] + '_depth.png') }];
  if (W) painted.wheel = [W.x + .5, W.h * .7 + 1.2, W.y + .7, .74]; // まん中の x・高さ・z と、輪の外がわの半径
  save(`data/maps/${r.id}.json`, { format: 'sternenring-next-map', version: 1, id: r.id, title: r.title, kind: 'interior', ...(front ? { footsteps: 'soft' } : {}), battlePlace: front ? 'forest' : 'dungeon', status: 'provisional',
    provenance: '2026-12-31 サニー「ダンジョンは１枚絵の形式で」「影渡りだけでない謎解きに」「何層かあるイメージ」「洞窟のそばに洞窟ダンジョン本」。tools/gen-cave-maps.mjs が作るためしの区画。場所・名前・物語は決まっていない。',
    width: r.w, height: r.h, tileSize: 32, legend: { '.': 'floor', '#': 'wall', D: 'door' }, collision: r.rows.map((s) => [...s].map((c) => c === '#' ? '#' : r.doors[c] ? 'D' : '.').join('')), heights: hs, ground: { tileset: 'tiles.pipoya-town', fill: 'floor', wall: 'wall', rows: null },
    exits, spawns: { default: { x: r.spawn[0], y: r.spawn[1], dir: r.spawn[2] } }, events, ...(gates.length ? { gates } : {}),
    ...(f ? { encounters: Array.from({ length: 1 }, () => ({ id: f.id, x: f.x, y: f.y, w: f.w, battle: f.battle, symbol: f.symbol.map((s) => `battle/img/enemies/${s}.png`), win: { [done]: true }, goneWhen: { flags: { [done]: true } } })) } : {}),
    stage: { look: 'dungeon', camera: { pitchDeg: 10, fovDeg: 90, distance: 3, follow: 'center-if-fits' }, orbs: { count: 0 }, painted: { only: true, ...painted, view: { ...camOf(r, r.cam), zoom: r.zoom ?? 1 } },
      layers: ['backdrop', 'back', 'mid', 'actors', 'front'].map((band) => ({ band, items: band === 'mid' && f ? [{ asset: 'placeholder:monster', x: L[0], y: L[1], w: L[2], h: L[3], standH: L[4], zOffset: .05, encounter: f.id }] : [] })) } });
}
const ids = Object.values(ROOMS).map((r) => r.id), world = read('data/world.json'); for (const id of ids) if (!world.maps.includes(id)) world.maps.splice(world.maps.indexOf('test-mystery') + 1, 0, id); save('data/world.json', world);
const audio = read('data/audio.json'); for (const id of ids) { audio.bgmByMap[id] = audio.bgmByMap['test-dungeon']; if (id !== ROOMS.front.id) audio.ambienceByMap[id] = 'stream'; } save('data/audio.json', audio);
const dlg = read('data/dialogue.json'), ask = (text) => [{ text, choose: [{ label: '入る', go: '!enter' }, { label: 'やめておく', go: '!close', back: true }] }];
dlg.lines['cave.book'] = ask('（仮）洞窟の絵の頁が、ひらいている。'); dlg.lines['cave.book.deep'] = ask('（仮）奥の間の絵の頁が、ひらいている。'); save('data/dialogue.json', dlg);
console.log('洞窟の地図', ids.length, '枚');
