// 町の地図（2026-11-30）：出入口のつながりから区画をマス目に並べる。ぶつからない・となりどうしが実際につながっている・建物の中からは外の区画が分かる
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { townLayout, outsideOf } from '../src/core/town-map.js';

const d = loadAll();

test('ノルンの9つの区画が、ぶつからずに 3×3 に並ぶ（中央広場がまん中、銀鹿亭前は西の通りの南）', () => {
  const L = townLayout(d.maps, { center: 'norn-square', prefix: 'norn-' });
  const at = Object.fromEntries(L.cells.map((c) => [c.id, [c.x, c.y]]));
  const keys = L.cells.map((c) => c.x + ',' + c.y); assert.equal(new Set(keys).size, keys.length, 'マスがぶつからない');
  assert.deepEqual(at['norn-square'], [0, 0]);
  assert.deepEqual(at['norn-north-gate'], [0, -1]); assert.deepEqual(at['norn-south-street'], [0, 1]);
  assert.deepEqual(at['norn-west-street'], [-1, 0]); assert.deepEqual(at['norn-east-street'], [1, 0]);
  assert.deepEqual(at['norn-inn-street'], [-1, 1]); assert.deepEqual(at['norn-nw'], [-1, -1]); assert.deepEqual(at['norn-ne'], [1, -1]); assert.deepEqual(at['norn-se'], [1, 1]);
  for (const c of L.cells) assert.ok(c.title && !c.title.startsWith('ノルン・'), c.id + ' の短い名前');
  assert.ok(L.links.some(([a, b]) => [a, b].sort().join() === ['norn-inn-street', 'norn-south-street'].sort().join()), '銀鹿亭前の右（東）は南の通りと南門（2026-12-06 サニー「銀鹿亭の右側は南門前」）');
  assert.ok(L.gates.some((g) => g.from === 'norn-west-street' && g.side === 'W'), '西門の外への出口');
});

test('東門の外の王道は、町のマス目に入れず、商店通りと東門から東への出口にする（2026-11-30 サニー「北東と南東の右がない」）', () => {
  const L = townLayout(d.maps, { center: 'norn-square', prefix: 'norn-', exclude: ['norn-kingsroad'] });
  assert.equal(L.cells.length, 9); assert.ok(!L.cells.some((c) => c.id.startsWith('norn-kingsroad')));
  assert.ok(Math.max(...L.cells.map((c) => c.x)) === 1, '東のはしは北東・商店通り・南東の列');
  assert.ok(L.gates.some((g) => g.from === 'norn-east-street' && g.to === 'norn-kingsroad' && g.side === 'E'), '東門の外への出口');
  const K = townLayout(d.maps, { center: 'norn-kingsroad', prefix: 'norn-kingsroad' });
  assert.ok(K.gates.some((g) => g.to === 'norn-east-street'), '王道からは町へもどる出口');
  /* 王道は2列×5段（2026-12-06 キュー775-5）：今の王道は A2（東門の外）。どの段も左右がつながる。1段目の北にカルディアとガステルの門 */
  const at = Object.fromEntries(K.cells.map((c) => [c.id, [c.x, c.y]]));
  assert.deepEqual(at, { 'norn-kingsroad': [0, 0], 'norn-kingsroad-a1': [0, -1], 'norn-kingsroad-b1': [1, -1], 'norn-kingsroad-b2': [1, 0], 'norn-kingsroad-a3': [0, 1], 'norn-kingsroad-b3': [1, 1], 'norn-kingsroad-a4': [0, 2], 'norn-kingsroad-b4': [1, 2], 'norn-kingsroad-a5': [0, 3], 'norn-kingsroad-b5': [1, 3] });
  for (const r of [-1, 0, 1, 2, 3]) { const [a, b] = Object.keys(at).filter((k) => at[k][1] === r).sort((p, q) => at[p][0] - at[q][0]); assert.ok(K.links.some(([p, q]) => [p, q].sort().join() === [a, b].sort().join()), r + '段目の左右がつながる'); }
  assert.ok(d.maps['norn-kingsroad-a1'].events.some((e) => e.pages[0].dialogue === 'map.norn.gate-permit') && d.maps['norn-kingsroad-b1'].events.some((e) => e.pages[0].dialogue === 'map.norn.gate-gastel'), '北の門は調べると今の言葉');
  assert.equal(d.maps['meadow-e'].exits.find((e) => e.id === 'east').to.map, 'norn-kingsroad-a4');
});

test('建物の中にいるときは、その建物のある外の区画が分かる', () => {
  assert.equal(outsideOf(d.maps, 'silver-deer-1f'), 'norn-inn-street');
  assert.equal(outsideOf(d.maps, 'norn-square'), 'norn-square');
});

test('ミニマップの絵：いまいる区画は金、メインは金の点・サブは白い点', async () => {
  const { minimapSvg } = await import('../src/ui/minimap.js');
  const L = townLayout(d.maps, { center: 'norn-square', prefix: 'norn-' });
  const svg = minimapSvg({ ...L, here: 'norn-inn-street', marks: { 'norn-inn-street': { main: 1, sub: 2 }, 'norn-ne': { main: 0, sub: 1 } } });
  assert.equal((svg.match(/<rect /g) || []).length, L.cells.length);
  assert.equal((svg.match(/fill="#f2c860"/g) || []).length, 1, 'いまここは一つ');
  assert.equal((svg.match(/class="mm-main"/g) || []).length, 1); assert.equal((svg.match(/class="mm-sub"/g) || []).length, 2);
});

test('いま立っている所：外では主人公の位置、建物の中ではその建物の入口', async () => {
  const { spotIn } = await import('../src/core/town-map.js');
  const m = d.maps['norn-inn-street'];
  const a = spotIn(d.maps, 'norn-inn-street', 'norn-inn-street', { x: 0, y: m.height - 1 });
  assert.ok(a.u < 0.05 && a.v > 0.9);
  const door = m.exits.find((e) => (e.to?.map || e.map || e.target) === 'silver-deer-1f');
  const b = spotIn(d.maps, 'norn-inn-street', 'silver-deer-1f', { x: 3, y: 3 });
  assert.ok(Math.abs(b.u - (door.x + 0.5) / m.width) < 1e-9 && Math.abs(b.v - (door.y + 0.5) / m.height) < 1e-9, '銀鹿亭の入口');
  assert.equal(spotIn(d.maps, 'norn-inn-street', 'test-mystery', { x: 1, y: 1 }), null);
});

test('エルデ森林の区画が並ぶ（分かれ道がまん中、村は西、ノルン寄りは東、森の奥は南。村の南に A3〜A5：2026-12-05 サニーのマップ案）。東の門はノルンの西の通りへ（2026-11-30 サニー「他の場所もお願い」）', () => {
  const L = townLayout(d.maps, { center: 'erde-forest-fork', prefix: 'erde-' });
  const at = Object.fromEntries(L.cells.map((c) => [c.id, [c.x, c.y]]));
  assert.deepEqual(at, { 'erde-forest-fork': [0, 0], 'erde-forest-east': [1, 0], 'erde-village': [-1, 0], 'erde-b3': [0, 1], 'erde-deep': [0, 2], 'erde-a3': [-1, 1], 'erde-a4': [-1, 2], 'erde-a5': [-1, 3], 'erde-a1': [-1, -1], 'erde-b1': [0, -1], 'erde-c1': [1, -1], 'erde-b5': [0, 3], 'erde-c5': [1, 3], 'erde-c4': [1, 2], 'erde-c3': [1, 1] });
  assert.ok(L.gates.some((g) => g.from === 'erde-forest-east' && g.side === 'E' && g.to === 'norn-west-street'));
  assert.equal(L.cells.find((c) => c.id === 'erde-forest-fork').title, '分かれ道'); /* 地方の名前は、区画の名前から外す */
});

test('ミニマップ：店のある区画に小さな茶色の札（2026-11-30）', async () => {
  const { minimapSvg } = await import('../src/ui/minimap.js');
  const L = townLayout(d.maps, { center: 'norn-square', prefix: 'norn-', exclude: ['norn-kingsroad'] });
  const svg = minimapSvg({ ...L, here: 'norn-square', marks: {}, shops: { 'norn-east-street': [{ u: 0.5, v: 0.5, name: '店' }] } });
  assert.equal((svg.match(/class="mm-shop"/g) || []).length, 1);
  assert.equal((minimapSvg({ ...L, here: 'norn-square', marks: {} }).match(/mm-shop/g) || []).length, 0, '店の情報が無ければ出さない');
});

test('ミニマップ：いまいる区画に、立っている所の赤い点（2026-11-30）', async () => {
  const { minimapSvg } = await import('../src/ui/minimap.js');
  const L = townLayout(d.maps, { center: 'norn-square', prefix: 'norn-', exclude: ['norn-kingsroad'] });
  assert.equal((minimapSvg({ ...L, here: 'norn-square', marks: {}, spot: { u: 0.5, v: 0.5 } }).match(/class="mm-me"/g) || []).length, 1);
  assert.equal((minimapSvg({ ...L, here: 'norn-square', marks: {} }).match(/mm-me/g) || []).length, 0, '位置が分からなければ出さない');
});

test('ノルン南の草原は 3列×2段。南門の前がまん中の上、西は森（C4・C5）へ、南門からノルンへもどれる（2026-12-06 キュー775-4）', () => {
  const L = townLayout(d.maps, { center: 'meadow-c', prefix: 'meadow-' });
  const at = Object.fromEntries(L.cells.map((c) => [c.id, [c.x, c.y]]));
  assert.deepEqual(at, { 'meadow-c': [0, 0], 'meadow-w': [-1, 0], 'meadow-e': [1, 0], 'meadow-s': [0, 1], 'meadow-sw': [-1, 1], 'meadow-se': [1, 1] });
  const ex = (id, e) => d.maps[id].exits.find((x) => x.id === e)?.to;
  assert.equal(ex('meadow-c', 'north').map, 'norn-south-street'); assert.equal(ex('norn-south-street', 'south-gate').map, 'meadow-c');
  assert.equal(ex('meadow-w', 'west').map, 'erde-c4'); assert.equal(ex('erde-c4', 'east').map, 'meadow-w');
  assert.equal(ex('meadow-sw', 'west').map, 'erde-c5'); assert.equal(ex('erde-c5', 'east').map, 'meadow-sw');
});
