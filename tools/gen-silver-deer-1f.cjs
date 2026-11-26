// 銀鹿亭の一階を広く、場所ごとの居心地を作る（2026-11-26 夜 作者「そうしたい」、世界観・シナリオ室 scenario/店と小さな宿の間取り_v01.md の追記）。
// 中央：大きめの卓（旅人や常連が集まる）／窓際：二人掛けの卓（ナハトとヴォルトの食事や軽口）／暖炉の近く：落ち着いた席／奥：カウンターとその向こうの台所／上階：客室へ続く回廊（吹き抜けを生かす）。
// 客室の数は増やさない（A〜D のまま）。広さは 20×14 → 26×16（試作の目安。採寸済みの値ではない）。中央の通路（扉の列）はあける。
// 使い方：<node> tools/gen-silver-deer-1f.cjs（data/maps/silver-deer-1f.json を作り直し、客室A〜D・銀鹿亭前の通りの着く所、tools/gen-town-life.cjs の客の席をそろえる）
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maps');
const read = (id) => JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
const write = (m) => fs.writeFileSync(path.join(dir, m.id + '.json'), JSON.stringify(m, null, 2) + '\n');
const m = read('silver-deer-1f');
const W = 26, H = 16, DX = 13; // 入口は手前の中央
const C = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (y === 0 || x === 0 || x === W - 1 || y === H - 1 ? '#' : '.')));
const ROOM = { 'room-a-door': [6, 0], 'room-b-door': [19, 0], 'room-c-door': [0, 4], 'room-d-door': [0, 7], 'front-door': [DX, H - 1] };
for (const [x, y] of Object.values(ROOM)) C[y][x] = 'D';
// 高さ：5＝2階の回廊（奥の列と左の列）、右はしに階段（4〜1）。客室A・Bの扉は奥の壁、C・Dは左の壁（回廊から入る）
const HT = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
  if (y === 0) return x === ROOM['room-a-door'][0] || x === ROOM['room-b-door'][0] ? '5' : '0';
  if (y === 1 && x >= 1 && x <= W - 2) return '5';
  if ((x === 1 && y >= 1 && y <= 9) || (x === 0 && (y === ROOM['room-c-door'][1] || y === ROOM['room-d-door'][1]))) return '5'; // 左の回廊と、その壁の扉（客室C・D）
  if (x === W - 2 && y >= 2 && y <= 5) return String(6 - y);
  return '0';
}).join(''));
const orig = {}; for (const L of m.stage.layers) for (const it of L.items) { const k = it.asset + '#' + (it.region || ''); if (!orig[k]) orig[k] = it; }
const like = (asset, region, extra) => ({ ...(orig[asset + '#' + (region || '')] || { asset, ...(region ? { region } : {}) }), ...extra });
const block = (x, y, w, h, ch = '#') => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) C[j][i] = ch; };
const back = [], mid = [], front = [];
// 奥：カウンター（c）と、その向こうの台所（かまど・樽）
back.push(like('tiles.pipoya-town', 'counter', { x: 4, y: 4, w: 7, h: 2 })); block(4, 4, 7, 2, 'c');
back.push(like('tiles.pipoya-town', 'hearth', { x: 5, y: 2, w: 3, h: 2 })); block(5, 2, 3, 2);
mid.push(like('placeholder:barrels', '', { x: 8, y: 2, w: 2, h: 1 })); block(8, 2, 2, 1);
// 奥の右：暖炉と、その前の落ち着いた席（小さな卓2つ）
back.push(like('tiles.pipoya-town', 'hearth', { x: 18, y: 2, w: 3, h: 2 })); block(18, 2, 3, 2);
// 卓：中央の大きめの卓・右の卓・暖炉の前の小卓2つ・窓際の二人掛け（左右）
const tables = [[6, 8, 5, 2], [16, 9, 3, 2], [16, 6, 2, 1], [20, 6, 2, 1], [21, 12, 2, 1], [3, 12, 2, 1]];
for (const [x, y, w, h] of tables) { mid.push(like('tiles.pipoya-town', 'table', { x, y, w, h })); block(x, y, w, h); }
mid.push(like('placeholder:barrels', '', { x: 23, y: 13, w: 2, h: 1 })); block(23, 13, 2, 1);
back.unshift(like('placeholder:rug', '', { x: 8, y: 6, w: 10, h: 7 }));
front.push(like('placeholder:pillar', '', { x: 0, y: 14, w: 1, h: 2 }), like('placeholder:pillar', '', { x: W - 1, y: 14, w: 1, h: 2 }));
m.width = W; m.height = H; m.collision = C.map((r) => r.join('')); m.heights = HT;
m.heightsNote = '2026-11-26 夜 tools/gen-silver-deer-1f.cjs：5＝吹き抜けの2階の回廊（奥の列と左の列）、右はしの階段（4〜1）。客室A〜Dは回廊から';
m.spawns = { default: { x: DX, y: H - 3, dir: 'up' } };
for (const e of m.exits) { const p = ROOM[e.id]; if (p) { e.x = p[0]; e.y = p[1]; } }
for (const L of m.stage.layers) L.items = { back, mid, front }[L.band] ?? L.items;
// 出来事：暖炉・カウンター（物語の最初の場面 scene.day01）・光る所
const EV = { hearth: [19, 3], counter: [7, 5], 'sparkle-sd-gallery': [1, 1], 'sparkle-sd-west': [1, 8], 'sparkle-sd-corner': [24, 14] };
for (const e of m.events) if (EV[e.id]) [e.x, e.y] = EV[e.id];
// 客の席（座る人の位置）。卓の横に座る。話す出来事（life-inn-guest1〜6）は席のマス
const SEATS = [[5.55, 9, 'right'], [11.45, 9, 'left'], [15.55, 10, 'right'], [19.45, 10, 'left'], [15.55, 6, 'right'], [22.45, 6, 'left'], [20.55, 12, 'right'], [5.45, 12, 'left'], [8.5, 10.3, 'back', 'sit'], [11.2, 6.45, 'back', 'stand']];
(m.stage.npcs || []).forEach((n, i) => { const s = SEATS[i]; if (!s) return; n.x = s[0]; n.z = s[1]; n.facing = s[2]; if (s[3]) n.pose = s[3]; });
const GUEST = [[5, 9], [11, 9], [15, 10], [19, 10], [15, 6], [22, 6]];
for (let i = 0; i < 6; i++) { const e = m.events.find((x) => x.id === 'life-inn-guest' + (i + 1)); if (e) [e.x, e.y] = GUEST[i]; }
m.stage.ceiling = Math.max(m.stage.ceiling || 7, 8);
m.provenance = (m.provenance || '') + ' ／ 2026-11-26 夜 一階を 26×16 に広げ、中央の大卓・窓際の二人席・暖炉そばの席・奥のカウンターと台所に（tools/gen-silver-deer-1f.cjs、シナリオ室 店と小さな宿の間取り_v01 の追記）。';
write(m);
// 客室A〜Dから戻る所
for (const [r, ex] of [['a', 'room-a-door'], ['b', 'room-b-door'], ['c', 'room-c-door'], ['d', 'room-d-door']]) {
  const room = read('silver-deer-room-' + r), p = ROOM[ex], to = room.exits.find((e) => e.to?.map === 'silver-deer-1f');
  if (to) to.to.arrive = p[1] === 0 ? { x: p[0], y: 1, dir: 'down' } : { x: 1, y: p[1], dir: 'right' };
  write(room);
}
// 銀鹿亭前の通りから入ったときに着く所（入口から2マス奥）
{ const s = read('norn-inn-street'), e = s.exits.find((x) => x.id === 'inn-door'); if (e) e.to.arrive = { x: DX, y: H - 3, dir: 'up' }; write(s); }
// gen-town-life.cjs の客の話す所も同じ席に（次に走らせてもずれないように）
{
  const p = path.join(__dirname, 'gen-town-life.cjs'); let t = fs.readFileSync(p, 'utf8');
  for (let i = 0; i < 6; i++) t = t.replace(new RegExp(`(id: 'life-inn-guest${i + 1}', x: )\\d+(, y: )\\d+`), `$1${GUEST[i][0]}$2${GUEST[i][1]}`);
  fs.writeFileSync(p, t);
}
console.log('silver-deer-1f', W + 'x' + H);
