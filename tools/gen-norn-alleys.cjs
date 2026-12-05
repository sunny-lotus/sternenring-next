// ノルンの南北の横丁（2026-12-06 サニー「銀鹿亭の通りの上に行く道なんかもちゃんと横丁ぽくして欲しい」「ノルンの上下を通る横丁もどこも書いてください」）。
// 家の列のすき間を通って、となりの地区（地図の上・下のはし）へ抜ける細い道を、石畳にして、頭の上に洗濯物の綱を渡し、道より広いすき間には樽・木箱を寄せる。
// 何度流しても同じ（この道具が足した物には alley: true、石畳には alley: 1 の印）。使い方：<node> tools/gen-norn-alleys.cjs → tools/build-maps-all.mjs
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maps');
const read = (id) => JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
const write = (m) => fs.writeFileSync(path.join(dir, m.id + '.json'), JSON.stringify(m, null, 2) + '\n');
const ids = fs.readdirSync(dir).map((f) => f.replace(/\.json$/, '')).filter((id) => /^norn-/.test(id) && !/^norn-(room|house|plaza|kingsroad)/.test(id));
let made = 0;
for (const id of ids) {
  const m = read(id); if (m.kind !== 'exterior' || !Array.isArray(m.stage?.paved)) continue;
  // 前の版の物を消す
  for (const L of m.stage.layers) if (L.items) L.items = L.items.filter((i) => !i.alley);
  m.stage.paved = m.stage.paved.filter((p) => !p.alley);
  if (m.alleyWalls) { m.collision = m.collision.map((row, y) => row.split('').map((c, x) => (m.alleyWalls.includes(x + ',' + y) ? '.' : c)).join('')); delete m.alleyWalls; }
  const C = m.collision.map((r) => r.split('')), H = m.height, walls = [];
  const wall = (x, y) => C[y]?.[x] === '#';
  for (const e of m.exits) {
    if (!(e.dir === 'up' && e.y === 0) && !(e.dir === 'down' && e.y === H - 1)) continue;
    if (!/^norn-/.test(e.to?.map || '') || /^norn-(room|house)/.test(e.to.map)) continue;
    const span = e.span || 1, step = e.y === 0 ? 1 : -1;
    // すき間の行：両わきが家（壁）にはさまれている間（左右に広がるすき間の幅も測る）
    const rows = [];
    for (let y = e.y + step; y > 0 && y < H - 1; y += step) {
      let l = e.x, r = e.x + span - 1;
      if ([...Array(span)].some((_, k) => wall(e.x + k, y))) break;
      while (l - 1 > 0 && !wall(l - 1, y)) l--; while (r + 1 < m.width - 1 && !wall(r + 1, y)) r++;
      if (r - l + 1 > span + 3) break; // 通りに出た
      rows.push({ y, l, r });
    }
    if (rows.length < 2) continue;
    const y0 = Math.min(e.y, ...rows.map((q) => q.y)), y1 = Math.max(e.y, ...rows.map((q) => q.y));
    const l = Math.min(...rows.map((q) => q.l)), r = Math.max(...rows.map((q) => q.r));
    m.stage.paved.push({ x: l - 1, y: y0, w: r - l + 3, h: y1 - y0 + 2, alley: 1 }); // 石畳（両わきの壁の下まで。通りの石畳につながるよう、1行よけいに）
    // 両わきに家の石の壁（横向きの板）：芝生が見えて「ひらけた所」に見えていたので、細い道に（2026-12-06）
    { const top = Math.min(...rows.map((q) => q.y)), n = rows.length; for (const x of [l - 1, r + 1]) m.stage.layers.find((q) => q.band === 'back').items.push({ asset: 'placeholder:town-wall', x, y: top, w: 1, h: n, standH: 3.4, zOffset: 0.02, side: true, alley: true }); }
    const mid = rows[Math.floor(rows.length / 2)].y;
    const L = (band) => m.stage.layers.find((q) => q.band === band).items;
    L('mid').push({ asset: 'placeholder:laundry', x: l - 0.5, y: mid, w: r - l + 2, h: 1, standH: 4.6, zOffset: 0.3, prop: true, solid: false, alley: true }); // 家と家のあいだに渡した洗濯物
    if (rows.length >= 3) L('mid').push({ asset: 'placeholder:lantern-string', x: l - 0.5, y: rows[rows.length - 1].y, w: r - l + 2, h: 1, standH: 5.2, zOffset: 0.3, prop: true, solid: false, alley: true }); // 口の上に灯りの綱
    // 道（出入口の幅）より広いすき間：わきに樽・木箱を寄せる（通る所はふさがない）
    let k = 0; for (const q of rows.slice(0, -1)) for (const x of [q.l, q.r]) {
      if (x >= e.x && x < e.x + span) continue; if (C[q.y][x] !== '.') continue; if (k++ % 2) continue;
      L('mid').push({ asset: `placeholder:${(x + q.y) % 2 ? 'barrels' : 'crates'}`, x, y: q.y, w: 1, h: 1, standH: 1.3, zOffset: 0.05, alley: true }); C[q.y][x] = '#'; walls.push(x + ',' + q.y);
    }
    made++;
  }
  if (walls.length) m.alleyWalls = walls;
  m.collision = C.map((r) => r.join(''));
  write(m);
}
console.log('横丁：' + made + ' 本');
