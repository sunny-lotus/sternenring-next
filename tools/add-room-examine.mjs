// 調べる物が1つも無いノルンの部屋に、今ある文（data/dialogue.json の life.house*・life.st-crates2）で「調べる」を入れる（779-778）。
// 新しい文は作らない。絵に合う文だけを選ぶ（花の無い食卓に「花が一輪」は使わない、など）。何度実行しても同じ結果になる。
// 使い方：node tools/add-room-examine.mjs のあと node tools/build-maps-all.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const dir = new URL('../data/maps/', import.meta.url);
/** @param {any} m */
const isWork = (m) => /倉庫|工房|仕分け場|店|塔|食堂|パン屋|荷物/.test(m.title) && !/家の中/.test(m.title);
const pickBy = (id, list) => list[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length];
const KINDS = [
  ['bed', /furn-(shared|child)_bed$/, (m) => (/宿の客室|塔/.test(m.title) ? 'life.house01-bed' : pickBy(m.id, ['life.house01-bed', 'life.house02-bed', 'life.house03-bed', 'life.house04-bed']))],
  ['table', /furn-(shared_table_chairs|tea_table)$/, (m, a) => (a.endsWith('tea_table') || isWork(m) || /宿/.test(m.title) ? 'life.house03-table' : pickBy(m.id, ['life.house01-table', 'life.house03-table', 'life.house04-table']))],
  ['barrel', /furn-shared_barrels$/, (m) => (isWork(m) ? 'life.house01-barrel' : pickBy(m.id, ['life.house02-barrel', 'life.house03-barrel', 'life.house04-barrel']))],
  ['hearth', /furn-baking_oven$/, (m) => (/台所/.test(m.title) || isWork(m) ? null : 'life.house06-hearth')],
  ['crates', /furn-shared_crates$/, (m) => (isWork(m) ? 'life.st-crates2' : null)],
];
let rooms = 0, count = 0; const empty = [];
for (const f of readdirSync(dir).filter((n) => /^norn-(room|house).*\.json$/.test(n))) {
  const url = new URL(f, dir), raw = readFileSync(url, 'utf8'), m = JSON.parse(raw);
  const old = (m.events || []).filter((e) => !e.id.startsWith('look-'));
  if (old.length || m.provenance === undefined && !m.stage) continue;
  const c = m.collision, open = (x, y) => c[y]?.[x] === '.', seen = new Set([m.spawns.default.x + ',' + m.spawns.default.y]), q = [m.spawns.default];
  while (q.length) { const p = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + a, y = p.y + b, k = x + ',' + y; if (open(x, y) && !seen.has(k)) { seen.add(k); q.push({ x, y }); } } }
  const npc = new Set((m.npcs || []).map((n) => n.x + ',' + n.y)), events = [], taken = new Set();
  const items = m.stage.layers.flatMap((l) => l.items).filter((i) => i.hangY === undefined && i.liftY === undefined);
  for (const [kind, re, line] of KINDS) {
    let best = null; const cells = [];
    for (const i of items.filter((it) => re.test(it.asset))) for (let y = i.y; y < i.y + i.h; y++) for (let x = i.x; x < i.x + i.w; x++) {
      if (open(x, y) || npc.has(x + ',' + y) || taken.has(x + ',' + y)) continue;
      const score = (seen.has(x + ',' + (y + 1)) ? 4 : seen.has((x - 1) + ',' + y) || seen.has((x + 1) + ',' + y) || seen.has(x + ',' + (y - 1)) ? 2.5 : 0) - Math.abs(x - (i.x + (i.w - 1) / 2)) * 0.5;
      if (score >= 1.2) cells.push([x, y]); // 前か横に立てるマスは、どれを調べても出る
      if (score >= 1.2 && (!best || score > best.score)) best = { x, y, score, asset: i.asset };
    }
    const d = best && line(m, best.asset);
    if (!d) continue;
    for (const [x, y] of cells) taken.add(x + ',' + y);
    const also = cells.filter(([x, y], i) => !(x === best.x && y === best.y) && cells.findIndex((c) => c[0] === x && c[1] === y) === i);
    events.push({ id: `look-${m.id.replace('norn-', '')}-${kind}`, x: best.x, y: best.y, ...(also.length ? { also } : {}), trigger: 'examine', pages: [{ dialogue: d }] });
  }
  if (events.length) { rooms++; count += events.length; } else empty.push(m.id);
  const next = { ...m, events }; if (!('events' in m) && !events.length) continue;
  const nl = raw.includes('\r\n') ? '\r\n' : '\n';
  const round = JSON.stringify(m, null, 2).replace(/\n/g, nl) + (raw.endsWith('\n') ? nl : '');
  if (round !== raw.replace(/(\d)\.0(?=[,\s\]])/g, '$1')) { // 「1.0」と「1」のちがいだけは、そろえてよい
    console.log('形がちがうので飛ばす', f); continue; }
  writeFileSync(url, JSON.stringify(next, null, 2).replace(/\n/g, nl) + (raw.endsWith('\n') ? nl : ''));
}
console.log(`${rooms}部屋に${count}か所。まだ何も無い部屋 ${empty.length}：${empty.join(' ')}`);
