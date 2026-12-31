// 1章の森のダンジョン（1枚絵の形）の地図を作る。間取りは tools/rooms/mori-plan.mjs。使い方：node tools/gen-mori-maps.mjs（つづけて tools/build-maps-all.mjs）
// 物語の出来事・敵・落とし物は、前の迷路（erde-bn1）と同じ旗・同じ会話のまま、部屋へ置きなおしたもの。入口は erde-c3 の頁の上に置いた本。
import { readFileSync, writeFileSync } from 'node:fs';
import { ROOMS, hAt, camOf } from './rooms/mori-plan.mjs';
import { saveBook } from './dungeon-book-data.mjs';
const at = (p) => new URL('../' + p, import.meta.url), read = (p) => JSON.parse(readFileSync(at(p), 'utf8')), save = (p, o) => writeFileSync(at(p), JSON.stringify(o, null, 2) + '\n');
const F = (o) => ({ flags: o }), spark = (old, line, give) => ({ flag: `sparkle.erde-bn1.${old}`, line, give }); // 落とし物の旗は前の迷路のまま（拾った人が、もう一度拾えないように）
const DROP = { s: spark('34-10', 'sparkle.fo-ne', { mats: { 光る苔: 2 } }), m2: spark('10-22', 'sparkle.fo-sw', { mats: { 苦い根: 1 } }), k: spark('10-6', 'sparkle.fo-se', { items: { 気付け薬: 1 } }) };
const FIGHT = { id: 'erde-boss', battle: 'ch1man', win: { 'story.erde.won': true }, after: 'story.erde.7', goto: { map: 'norn-inn-street', x: 25, y: 11, dir: 'left', dialogue: 'story.norn.8' } };
const STORY = {
  m1: [{ id: 'story-erde-deep', x: 4, y: 6, rx: 2, ry: 0, trigger: 'step', note: '第1章 v07「4 探索」：入った所で始まる', pages: [{ when: F({ 'story.norn.chase': true, 'story.erde.deep': false }), dialogue: 'story.erde.4', set: F({ 'story.erde.trace': true, 'story.erde.deep': true }), mark: true }, {}] }],
  m4: [{ id: 'story-erde-catch', x: 7, y: 6, rx: 3, ry: 0, trigger: 'step', note: '第1章「5 追いつく」と決戦', pages: [{ when: F({ 'story.erde.deep': true, 'story.erde.caught': false }), dialogue: 'story.erde.4e', set: F({ 'story.erde.caught': true }), fight: FIGHT, mark: true }, { when: F({ 'story.erde.caught': true, 'story.erde.won': false }), dialogue: 'story.erde.6b', fight: FIGHT, mark: true }, {}] }] };
const FOE = { m2: { id: 'erde-tutorial', battle: 'ch1first', win: { 'story.erde.fought': true }, after: 'story.erde.4b', goneWhen: F({ 'story.erde.fought': true }), symbol: ['battle/img/enemies/sr-norma.png'], note: '足あとの続く道をふさぐ魔獣（CH1-04D）。森ではじめての戦いなら戦いの案内' }, s: { id: 'erde-pack', battle: 'ch1swarm', win: { 'erde.mori.pack': true }, goneWhen: F({ 'erde.mori.pack': true }), symbol: ['battle/img/enemies/sr-pup.png'], note: '寄り道の先の群れ。たたかわなくても先へ進める' } };
const here = { showWhen: F({ 'story.erde.deep': true, 'story.erde.won': false }), status: 'provisional', turn: false };
const NPC = { m4: [{ id: 'story-helper', sprite: 'mob04', tone: '#5a6a4a', x: 8, y: 3, dir: 'right', ...here, hideWhen: F({ 'story.norn.ended': true }), note: 'エルゼ' }, { id: 'story-man', sprite: 'mob03', tone: '#3e3430', x: 9, y: 3, dir: 'left', ...here, note: 'エルゼを連れた男（名前なし。絵は仮）' }] };
for (const [key, r] of Object.entries(ROOMS)) {
  const img = (s) => `assets/rooms/mori_${key}${s}`, doorAt = {}; r.rows.forEach((s, y) => [...s].forEach((c, x) => { if (r.doors[c]) doorAt[c] = [x, y]; }));
  const exits = Object.entries(r.doors).map(([c, d]) => { const o = { id: d.id, x: doorAt[c][0], y: doorAt[c][1], dir: d.dir, effect: 'room' }; if (!d.to) return { ...o, to: { map: 'erde-c3', exit: 'bn-gate', arrive: { x: 30, y: 4, dir: 'down' } } }; const [k, id] = d.to, [x, y, dir] = Object.values(ROOMS[k].doors).find((q) => q.id === id).at; return { ...o, to: { map: ROOMS[k].id, exit: id, arrive: { x, y, dir } } }; });
  const events = [...(STORY[key] || [])], q = DROP[key], L = r.fly, f = FOE[key], p = r.foe || r.pack;
  if (q) events.push({ id: 'drop-' + key, x: r.drop.x, y: r.drop.y, trigger: 'examine', status: 'provisional', sparkle: { flag: q.flag }, pages: [{ when: F({ [q.flag]: true }), dialogue: 'sparkle.empty' }, { dialogue: q.line, set: F({ [q.flag]: true }), give: q.give }] });
  if (L) events.push({ id: 'fly-' + key, x: L.x, y: L.y, also: [[L.x, L.y + 1]] /* 横から向いても届く */, trigger: 'examine', status: 'provisional', sparkle: { flag: L.flag }, note: 'ホタルの切り株：ふれると明るくなり、足あとが見える', pages: [{ when: F({ [L.flag]: true }) }, { quiet: true, se: ['sfx.mystery.solved'], say: 'mori-light', set: F({ [L.flag]: true }) }] });
  const hs = r.rows.map((s, y) => [...s].map((c, x) => hAt(r, x, y) ?? Math.max(0, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => hAt(r, x + i, y + j) ?? 0))).join('')), a = L ? '_dark' : '';
  save(`data/maps/${r.id}.json`, { format: 'sternenring-next-map', version: 1, id: r.id, title: r.title, kind: 'interior', footsteps: 'soft', battlePlace: 'forest', status: 'provisional',
    provenance: '2026-12-31 サニー「森の１章のダンジョンでできますか？」。1枚絵の部屋。tools/gen-mori-maps.mjs が作る。部屋の形と謎は仮。',
    width: r.w, height: r.h, tileSize: 32, legend: { '.': 'floor', '#': 'wall', D: 'door' }, collision: r.rows.map((s) => [...s].map((c) => c === '#' ? '#' : r.doors[c] ? 'D' : '.').join('')), heights: hs, ground: { tileset: 'tiles.pipoya-town', fill: 'floor', wall: 'wall', rows: null },
    exits, spawns: { default: { x: r.spawn[0], y: r.spawn[1], dir: r.spawn[2] } }, events, ...(NPC[key] ? { npcs: NPC[key] } : {}), ...(L ? { gates: [{ id: 'lit', x: L.x, y: L.y, w: 1, h: 1, open: F({ [L.flag]: true }) }] } : {}),
    ...(f ? { encounters: [{ x: p.x, y: p.y, ...f }] } : {}),
    stage: { look: 'dungeon', camera: { pitchDeg: 10, fovDeg: 90, distance: 3, follow: 'center-if-fits' }, orbs: { count: 0 }, painted: { only: true, night: img(a + '.webp'), depth: img(a + '_depth.png'), ...(L ? { states: [{ gate: 'lit', night: img('_lit.webp'), depth: img('_lit_depth.png') }] } : {}), view: { ...camOf(r, { mTop: .86, ...r.cam }), zoom: r.zoom ?? 1 } },
      layers: ['backdrop', 'back', 'mid', 'actors', 'front'].map((band) => ({ band, items: band === 'mid' && f ? [{ asset: 'placeholder:monster', x: p.look[0], y: p.look[1], w: p.look[2], h: p.look[3], standH: p.look[4], zOffset: .05, encounter: f.id }] : [] })) } });
}
const ids = Object.values(ROOMS).map((r) => r.id), world = read('data/world.json'); world.maps = world.maps.filter((m) => m !== 'erde-bn1'); /* 前の迷路は、この6部屋に入れかえた */ for (const id of ids) if (!world.maps.includes(id)) world.maps.splice(world.maps.indexOf('erde-c3') + 1, 0, id); save('data/world.json', world);
const audio = read('data/audio.json'); delete audio.bgmByMap['erde-bn1']; for (const id of ids) audio.bgmByMap[id] = 'bgm.field.erde-forest'; audio.ambienceByMap[ROOMS.m3.id] = 'stream'; save('data/audio.json', audio);
saveBook('mori', { title: '1章ブックヌック', picture: 'assets/rooms/mori_m1_dark.webp', lines: [{ text: '木々の間で、細い道が枝分かれしている。', source: 'シナリオ室 本の手記と森の言葉_v01（だれの手記かは未決）' }, { text: '通った道を確かめながら、足元にも目を配る。', source: 'シナリオ室 本の手記と森の言葉_v01（だれの手記かは未決）' }], at: { m1: [45, 150], m2: [125, 150], m3: [205, 150], s: [85, 60], k: [287, 158], m4: [215, 55] } }, ROOMS);
// 入口：頁の上の本。前の門の立て板を、本の置物に入れかえる
const c3 = read('data/maps/erde-c3.json'), g = c3.exits.find((e) => e.id === 'bn-gate'), [x, y, dir] = ROOMS.m1.doors.A.at;
Object.assign(g, { effect: 'room', to: { map: ROOMS.m1.id, exit: 'front-gate', arrive: { x, y, dir } }, confirm: [{ book: 'mori' }] });
delete c3.stage.townArt.boards['book-nook']; c3.stage.townArt.boards['dungeon-book'] = 'book_mori.webp';
for (const l of c3.stage.layers) l.items = l.items.map((i) => /book-nook|dungeon-book/.test(i.asset) ? { asset: 'placeholder:dungeon-book', x: 28.5, y: 2, w: 4, h: 2, standH: 3.6, showH: 3.6, zOffset: 0.1, note: '1章ブックヌックの本（美術室の絵 assets/forest/book_mori.webp、2026-12-31）' } : i);
save('data/maps/erde-c3.json', c3); console.log('森の地図', ids.length, '枚');
