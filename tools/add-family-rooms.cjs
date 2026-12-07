// 家族ごとの住まい（2026-11-29）：世界観・シナリオ室「家族構成に合わせた住居内装_v02.json」（STORY-ALL-INTERIORS-20261126 revision3。届いていたのに入っていなかった）。
// 20軒の家（いまは1部屋）に、資料の部屋（台所・夫婦寝室・その人の部屋・子どもの部屋・帳面室 など）を別の部屋としてつなぐ。いまの部屋は「共用室（生活室）」のまま。
// 2階の部屋は「（2階）」と名に書くだけ（階段はまだ作らない。扉でつなぐ）。家具の絵は美術室 内装_地区_v01（district/）。人は置かない（だれがどの部屋にいるかは資料どおりの名前だけ）。
// 扉は、いまの部屋の左・右・奥の壁で、内側のマスが空いている所に。前に足した扉（id が fam- で始まる）と別室の地図は毎回作り直す（何度流しても同じ結果）。
// 使い方：node tools/add-family-rooms.cjs（gen-norn-town.cjs・gen-house-interiors.cjs で家を作り直したら、そのあとにもう一度流す）
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), MD = path.join(ROOT, 'data', 'maps');
const SRC = path.join(process.env.USERPROFILE || 'C:/Users/takhy', 'OneDrive/ドキュメント/ChatGPT/物語/production/claude/scenario/家族構成に合わせた住居内装_v02.json');
const V = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const IA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'interior-art.json'), 'utf8'));
const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'npc-roster.json'), 'utf8')).npcs;
const isChild = (name) => roster.some((n) => n.name === name && /子ども/.test(n.age || ''));
const read = (id) => JSON.parse(fs.readFileSync(path.join(MD, id + '.json'), 'utf8'));
const write = (m) => fs.writeFileSync(path.join(MD, m.id + '.json'), JSON.stringify(m, null, 2) + '\n');
const FURN_H = { shared_bed: 0.5, shared_cupboard: 1.1, shared_hearth_pot: 0.6, shared_chest: 0.3, shared_household_shelf: 1.1, shared_pottery: 0.2 };
const H_ = (f) => (IA.scale.visualHeightCharacterUnits[f] ?? FURN_H[f] ?? 0.5) * 2.4;
// 部屋の種類ごとの家具 [絵, x, y, 幅, {hang}]。部屋は 8×6（中は x1〜6・y1〜4）。扉の前（左右の壁の y2）はあける
const KIND = {
  kitchen: { title: '台所', list: [['baking_oven', 1, 1, 3], ['shared_hearth_pot', 4, 1, 1, { hang: 1.6 }], ['shared_cupboard', 5, 1, 2], ['kneading_table', 3, 3, 3], ['shared_pottery', 1, 4, 1]] },
  couple: { title: '夫婦の寝室', list: [['shared_bed', 2, 1, 3], ['shared_chest', 5, 1, 1], ['clothes_rail', 6, 1, 1], ['stool', 1, 3, 1], ['knitting_basket', 6, 3, 1], ['shared_rug', 2, 3, 4, { rug: 1 }]] },
  single: { title: 'の部屋', list: [['shared_bed', 2, 1, 3], ['shared_chest', 5, 1, 1], ['clothes_rail', 6, 1, 1], ['stool', 6, 3, 1], ['shared_rug', 2, 3, 3, { rug: 1 }]] },
  elder: { title: 'の部屋', list: [['shared_bed', 2, 1, 3], ['shared_chest', 5, 1, 1], ['rocking_chair', 5, 3, 1], ['knitting_basket', 1, 3, 1], ['shared_rug', 2, 3, 3, { rug: 1 }]] },
  child: { title: 'の部屋', list: [['child_bed', 2, 1, 2], ['toys_chest', 4, 1, 1], ['shared_chest', 5, 1, 1], ['knitting_basket', 6, 1, 1], ['stool', 5, 3, 1], ['shared_rug', 2, 3, 3, { rug: 1 }]] },
  children: { title: '子どもの部屋', list: [['child_bed', 1, 1, 2], ['toys_chest', 3, 1, 1], ['child_bed', 4, 1, 2], ['knitting_basket', 6, 1, 1], ['stool', 2, 3, 1], ['knitting_basket', 5, 3, 1], ['shared_rug', 2, 3, 4, { rug: 1 }]] },
  ledger: { title: '帳面の部屋', list: [['closed_bookcase', 1, 1, 1], ['ledger_desk', 2, 1, 2], ['shared_household_shelf', 5, 1, 2], ['stool', 3, 2, 1]] },
  bedroom: { title: '寝間', list: [['shared_bed', 2, 1, 3], ['shared_chest', 5, 1, 1], ['shared_rug', 2, 3, 3, { rug: 1 }]] },
};
const elders = new Set(roster.filter((n) => /年寄り/.test(n.age || '')).map((n) => n.name));
function kindOf(room, members) {
  if (/台所/.test(room) && !/生活室|共用室/.test(room)) return ['kitchen', '台所'];
  if (/夫婦寝室/.test(room)) return ['couple', '夫婦の寝室'];
  if (/子ども二人/.test(room)) return ['children', '子どもの部屋'];
  if (/帳面|家事|作業|仕事/.test(room)) return ['ledger', room];
  if (/^寝室$/.test(room)) return ['bedroom', '寝間'];
  const m = room.match(/^(.+)の部屋$/);
  if (m) { const who = m[1]; return [isChild(who) ? 'child' : elders.has(who) ? 'elder' : 'single', who + 'の部屋']; }
  return null;
}
const SW = 8, SH = 6, OPP = { up: 'down', down: 'up', left: 'right', right: 'left' }, STEP = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] };
const wp = path.join(ROOT, 'data', 'world.json'), world = JSON.parse(fs.readFileSync(wp, 'utf8'));
const ap = path.join(ROOT, 'data', 'audio.json'), audio = JSON.parse(fs.readFileSync(ap, 'utf8'));
// 前の回の別室を消す
for (const id of world.maps.filter((x) => /-fam\d$/.test(x))) { try { fs.unlinkSync(path.join(MD, id + '.json')); } catch {} delete audio.bgmByMap[id]; }
world.maps = world.maps.filter((x) => !/-fam\d$/.test(x));
const report = [];
for (const h of V.houses) {
  const main = read(h.home);
  for (const e of main.exits.filter((x) => /^fam-/.test(x.id))) main.collision[e.y] = main.collision[e.y].slice(0, e.x) + '#' + main.collision[e.y].slice(e.x + 1);
  main.exits = main.exits.filter((x) => !/^fam-/.test(x.id));
  const rooms = [...String(h.groundFloor).split('、').slice(1).map((r) => [r, false]), ...(h.upperFloor && h.upperFloor !== 'なし' ? String(h.upperFloor).split('、').map((r) => [r, true]) : [])];
  // 寝る部屋が別にある家は、いまの部屋（共用室）の寝台を外す（寝台は寝室へ。外した所は通れる）。寝台を調べる出来事（id が -bed で終わる）も寝室へ移す（famBedEvents に残しておき、毎回寝室に置き直す）
  const sleeps = rooms.some(([r]) => /寝室|の部屋|寝間/.test(r));
  if (sleeps) { main.famBedEvents = [...(main.famBedEvents || []), ...(main.events || []).filter((e) => /-bed$/.test(e.id))]; main.events = (main.events || []).filter((e) => !/-bed$/.test(e.id)); }
  let bedEventsLeft = sleeps ? [...(main.famBedEvents || [])] : [];
  if (sleeps) for (const L of main.stage.layers) L.items = L.items.filter((it) => {
    if (!/^placeholder:(bed|furn-shared_bed|furn-child_bed)$/.test(it.asset)) return true;
    for (let j = it.y; j < it.y + (it.h || 1); j++) main.collision[j] = main.collision[j].slice(0, it.x) + '.'.repeat(it.w || 1) + main.collision[j].slice(it.x + (it.w || 1));
    return false;
  });
  const C = main.collision.map((r) => [...r]), W = main.width, H = main.height;
  const exitAt = (x, y) => main.exits.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1);
  const cand = []; // [x, y, dir]：左の壁・右の壁（上から）、奥の壁（左から）
  for (let y = 1; y < H - 2; y++) { cand.push([0, y, 'left']); cand.push([W - 1, y, 'right']); }
  for (let x = 1; x < W - 1; x++) cand.push([x, 0, 'up']);
  // 入口から歩いて行けるマス（家具で部屋が分かれていることがある。行けない所に扉を付けない）
  const people = new Set([...(main.npcs || []), ...(main.events || [])].map((n) => n.x + ',' + n.y)); // 町の人・出来事の立つマスは、扉の前にも通り道にもしない
  const reach = new Set(), q = [[main.spawns.default.x, main.spawns.default.y]];
  while (q.length) { const [qx, qy] = q.pop(), key = qx + ',' + qy; if (reach.has(key) || C[qy]?.[qx] !== '.' || (people.has(key) && !(qx === main.spawns.default.x && qy === main.spawns.default.y))) continue; reach.add(key); q.push([qx + 1, qy], [qx - 1, qy], [qx, qy + 1], [qx, qy - 1]); }
  const used = [], pending = []; let k = 0;
  for (const [room, upper] of rooms) {
    const kd = kindOf(room.trim(), h.members); if (!kd) { report.push(`${h.id} ${room}：種類が分からない`); continue; }
    let spot = cand.find(([x, y, d]) => { const ix = x + STEP[d][0], iy = y + STEP[d][1]; return C[y][x] === '#' && C[iy]?.[ix] === '.' && reach.has(ix + ',' + iy) && !exitAt(x, y) && !used.some(([ux, uy]) => Math.abs(ux - x) + Math.abs(uy - y) < 3); });
    let host = { map: main, C, exitId: () => 'fam-' + (k + 1) };
    if (!spot && pending.length) { // いまの部屋に扉の場所が無いときは、前の別室（たいてい親の寝室）の奥・右・左の壁から（家の奥の部屋どうしをつなぐ）
      const pm = pending[pending.length - 1], PC = pm.collision.map((r) => [...r]);
      const pc = []; for (let px = 1; px < SW - 1; px++) pc.push([px, 0, 'up']); for (let py = 1; py < SH - 1; py++) { pc.push([SW - 1, py, 'right']); pc.push([0, py, 'left']); }
      spot = pc.find(([x, y, d]) => { const ix = x + STEP[d][0], iy = y + STEP[d][1]; return PC[y][x] === '#' && PC[iy]?.[ix] === '.' && !pm.exits.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1) && !pm.events.some((e) => e.x === ix && e.y === iy); });
      if (spot) host = { map: pm, C: PC, exitId: () => 'fam-' + (k + 1) };
    }
    if (!spot) { report.push(`${h.id} ${room}：扉を付けられる壁が無い`); continue; }
    const [x, y, d] = spot; if (host.map === main) used.push(spot); host.C[y][x] = 'D'; k++;
    if (host.map !== main) host.map.collision = host.C.map((r) => r.join(''));
    const sid = `${h.home}-fam${k}`, inMain = { x: x + STEP[d][0], y: y + STEP[d][1] };
    const sd = d === 'left' ? [SW - 1, 2, 'right'] : d === 'right' ? [0, 2, 'left'] : d === 'down' ? [Math.floor(SW / 2), 0, 'up'] : [Math.floor(SW / 2), SH - 1, 'down'], inSub = { x: sd[0] + STEP[sd[2]][0], y: sd[1] + STEP[sd[2]][1] };
    host.map.exits.push({ id: 'fam-' + k, x, y, dir: d, effect: 'nook-in', ...(upper ? { sign: '2階' } : {}), to: { map: sid, exit: 'door', arrive: { ...inSub, dir: OPP[sd[2]] } } }); // sign：扉の上の小さな札（2階の部屋。階段はまだ無いので、2階だと分かるように）
    // 別室
    const SC = Array.from({ length: SH }, (_, j) => Array.from({ length: SW }, (_, i) => (j === 0 || i === 0 || i === SW - 1 || j === SH - 1 ? '#' : '.')));
    SC[sd[1]][sd[0]] = 'D';
    const tex = { ...main.stage.textures, cuts: { ...(main.stage.textures.cuts || {}) }, base: 'assets/interiors/' }, back = [], mid = [];
    for (const [f, fx, fy, fw, o = {}] of KIND[kd[0]].list) {
      const a = IA.art[f]; if (!a) continue;
      tex[f] = 'district/' + f + '.webp'; if (a.size) tex.cuts[f] = [[0, 0, a.size[0] - 1, a.size[1] - 1], a.size[0], a.size[1]];
      if (o.rug) { back.push({ asset: 'placeholder:rug', x: fx, y: fy, w: fw, h: o.rug, standH: 0.05 }); tex.rug = tex[f]; tex.cuts.rug = tex.cuts[f]; continue; }
      if (o.hang || a.kind === 'hanging') { back.push({ asset: 'placeholder:furn-' + f, x: fx, y: fy, w: fw, h: 1, standH: H_(f), hangY: o.hang ?? 2.3 }); continue; }
      if ([...Array(fw).keys()].some((i) => SC[fy][fx + i] !== '.' || (fx + i === inSub.x && fy === inSub.y))) continue;
      mid.push({ asset: 'placeholder:furn-' + f, x: fx, y: fy, w: fw, h: 1, standH: H_(f) }); for (let i = 0; i < fw; i++) SC[fy][fx + i] = '#';
    }
    const title = (main.title || '家').replace(/（.*?）$/, '') + '・' + kd[1] + (upper ? '（2階）' : '') + '（仮・無人）';
    pending.push({ format: 'sternenring-next-map', version: 1, id: sid, title, kind: 'interior', footsteps: 'wood', status: 'provisional',
      provenance: `2026-11-29 tools/add-family-rooms.cjs：シナリオ室 家族構成に合わせた住居内装_v02 の ${h.id}（${h.members.join('・')}）の「${room}」${upper ? '（2階。階段はまだ無く扉でつなぐ）' : ''}。人は置かない`,
      width: SW, height: SH, tileSize: 32, legend: { '.': 'floor', '#': 'wall', D: 'door' }, collision: SC.map((r) => r.join('')),
      ground: main.ground, exits: [{ id: 'door', x: sd[0], y: sd[1], dir: sd[2], effect: 'nook-out', to: { map: host.map.id, exit: 'fam-' + k, arrive: { ...inMain, dir: OPP[d] } } }],
      spawns: { default: { ...inSub, dir: OPP[sd[2]] } }, events: /couple|single|elder|child|children|bedroom/.test(kd[0]) && bedEventsLeft.length ? bedEventsLeft.splice(0).map((e) => ({ ...e, x: 3, y: 1 })) : [],
      stage: { ...main.stage, textures: tex, layers: [{ band: 'backdrop', items: [] }, { band: 'back', items: back }, { band: 'mid', items: mid }, { band: 'actors', items: [] }, { band: 'front', items: [] }] } });
    world.maps.splice(world.maps.indexOf(h.home) + k, 0, sid); audio.bgmByMap[sid] = audio.bgmByMap[h.home];
  }
  main.collision = C.map((r) => r.join('')); write(main); for (const pm of pending) write(pm);
  console.log(h.id, h.home, '別室', k);
}
fs.writeFileSync(wp, JSON.stringify(world, null, 2) + '\n'); fs.writeFileSync(ap, JSON.stringify(audio, null, 2) + '\n');
if (report.length) console.log(report.join('\n'));
