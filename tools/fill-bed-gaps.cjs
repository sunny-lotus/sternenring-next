// 寝台を寝室へ移した家の居間（共用室）は、奥の壁がぽっかり空く（2026-11-29 作業キュー18）。そこに戸棚か棚を1つ置く。
// 置くのは奥の壁ぞい（y=1）で、物の置かれていない3マス以上の続きのまん中。扉・町の人・出来事のとなりは避け、置いたあと入口から扉・人・出来事へ歩いて行けるかを確かめる（行けなくなるなら置かない）。
// 前に置いた物（bedGap: true）だけを入れかえる（何度流しても同じ結果）。tools/add-family-rooms.cjs を流し直したら、そのあとにもう一度流す。
// 使い方：node tools/fill-bed-gaps.cjs
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maps');
const KINDS = ['shared_cupboard', 'shared_household_shelf'];
const ART = { shared_cupboard: ['district/shared_cupboard.webp', [[0, 0, 289, 511], 290, 512]], shared_household_shelf: ['district/shared_household_shelf.webp', [[0, 0, 335, 511], 336, 512]] }; // 絵と切り抜きの範囲（部屋の stage.textures に無ければ足す。無いと仮の形になる）
let n = 0; const out = [];
for (const f of fs.readdirSync(dir).filter((f) => /^norn-.*\.json$/.test(f)).sort()) {
  const file = path.join(dir, f), m = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!m.famBedEvents || !m.stage?.layers) continue;
  const C = m.collision.map((r) => [...r]);
  for (const L of m.stage.layers) L.items = L.items.filter((it) => { if (!it.bedGap) return true; for (let x = it.x; x < it.x + it.w; x++) C[it.y][x] = '.'; return false; });
  const covered = new Set();
  for (const L of m.stage.layers) for (const it of L.items) if (!it.rug) for (let x = it.x; x < it.x + (it.w || 1); x++) for (let y = it.y; y < it.y + (it.h || 1); y++) covered.add(x + ',' + y);
  const marks = [...(m.exits || []), ...(m.npcs || []), ...(m.events || []), m.spawns.default];
  const near = (x, y) => marks.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1);
  const free = (x) => C[1][x] === '.' && C[0][x] === '#' && !covered.has(x + ',1') && !near(x, 1);
  let best = null;
  for (let x = 1; x < m.width - 1;) { if (!free(x)) { x++; continue; } let e = x; while (e < m.width - 1 && free(e)) e++; if (!best || e - x > best[1] - best[0]) best = [x, e]; x = e; }
  let placed = '';
  if (best && best[1] - best[0] >= 3) {
    const w = 2, x0 = Math.floor((best[0] + best[1] - w) / 2), kind = KINDS[n % 2];
    for (let x = x0; x < x0 + w; x++) C[1][x] = '#';
    // 入口から、扉の内側・人・出来事のとなりへ行けるか
    const reach = new Set(), q = [[m.spawns.default.x, m.spawns.default.y]];
    while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (reach.has(k) || C[y]?.[x] !== '.') continue; reach.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    const ok = marks.every((e) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has((e.x + dx) + ',' + (e.y + dy))));
    if (ok) {
      const back = m.stage.layers.find((L) => L.band === 'mid') || m.stage.layers[1];
      back.items.push({ asset: 'placeholder:furn-' + kind, x: x0, y: 1, w, h: 1, standH: 2.64, bedGap: true });
      const tx = m.stage.textures; if (tx && !tx[kind]) { tx[kind] = ART[kind][0]; tx.cuts = { ...(tx.cuts || {}), [kind]: ART[kind][1] }; }
      placed = `${kind} x${x0}`; n++;
    } else { for (let x = x0; x < x0 + w; x++) C[1][x] = '.'; placed = '置くと道がふさがるので置かない'; }
  } else placed = '空きが3マス未満なので置かない';
  m.collision = C.map((r) => r.join(''));
  fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
  out.push(`${f.replace('.json', '')}：${placed}`);
}
console.log(out.join('\n'));
