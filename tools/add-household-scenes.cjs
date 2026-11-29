// 家族の会話（シナリオ室 家族とご近所の会話_v01、STORY-HOUSEHOLD-TALK-20261129。置き方はプロデュース室が A を採用）：
// 「家に入ったときの一場面」。その家にいるあいだだけ、そろう人（来客・店番の家族）が居間にいて、家の人か、そろった人に話しかけると会話が始まる。
// 出入りするだけでは始まらない。最後まで読んだら既読（seen.<話のID>。物語の条件・ほうび・ToDo には使わない）。家を出れば、みんな元の場所（店・通り）の人にもどる。
// 物語の騒ぎのあいだ（story.norn.meal があって story.norn.ended がまだ）は出さない。HH-F08 は、ニコの「るすばん」の話を聞いたあとだけ（母が帰ってきた話なので）。
// エルゼの出る回（F07・S04）は異変の前だけ、オットーの回（S03）は物語の前だけ、ナハト・ヴォルトが話す回（S01・S03）は二人が隊列にいるときだけ。
// 地図には homeScenes（条件）と、scene の付いた人（そろう人。元の人と同じ id＝同じ固有の絵）を足す。言葉は dialogue.json の household.<ID>（表情は使わず、名前と文だけ）。
// 何度流しても同じ結果（前に足した scene の人・household. の言葉だけを入れかえる）。使い方：node tools/add-household-scenes.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(process.env.USERPROFILE || 'C:/Users/takhy', 'OneDrive/ドキュメント/ChatGPT/物語/production/claude/scenario/家族とご近所の会話_v01.json');
const S = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const BUSY = [{ flags: { 'story.norn.meal': true, 'story.norn.ended': false } }]; // 物語の騒ぎのあいだ
// 話ごとの置き方：map＝家、host＝その家にもともといる人の id（いなければ省く）、guests＝[名前, x, y, 向き]（x を省くと、道をふさがない所を自動で選ぶ）
// when＝出る条件。ナハト・ヴォルトが話す回は、二人が隊列にいるときだけ（シナリオの partyRequires）
const BEFORE_ALARM = { flags: { 'story.norn.alarm': false } }; // エルゼ（銀鹿亭の手伝い）は異変のあといなくなり、まだ戻っていない（ended を帰還とみなさない）
const BEFORE_STORY = { flags: { 'story.norn.meal': false } }; // オットーは物語の中心の人なので、物語が始まる前だけ
const PLAN = {
  'HH-F01': { host: 'life-house04-resident', guests: [['マティルダ', 1, 3, 'down'], ['ティム', 5, 3, 'down'], ['エッダ', 5, 5, 'up']] },
  'HH-F08': { host: 'life-house10-resident', when: { flags: { 'life.house10-resident': true } }, guests: [['イーダ', 1, 3, 'down'], ['ティム', 5, 3, 'down'], ['ディート', 5, 5, 'up']] },
  'HH-F02': {}, 'HH-F03': {}, 'HH-F04': {}, 'HH-F05': {}, 'HH-F06': {},
  'HH-F07': { host: 'life-house16-resident', when: BEFORE_ALARM },
  'HH-F09': {}, 'HH-F10': { host: 'life-house13-resident' }, 'HH-F11': { host: 'life-house01-resident' }, 'HH-F12': { host: 'life-house07-resident' },
  'HH-F13': {}, 'HH-F14': {}, 'HH-F15': {}, 'HH-F16': {},
  'HH-S01': {}, 'HH-S02': { host: 'life-house22-resident' }, 'HH-S03': { when: BEFORE_STORY }, 'HH-S04': { when: BEFORE_ALARM }
};
const PARTY_NAME = { ナハト: 'nacht', ヴォルト: 'volt', フレア: 'flare', セレナ: 'serena', リヒト: 'licht' };
const assets = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/assets.json'), 'utf8'));
const idOf = Object.fromEntries((assets.cast || []).filter((c) => c.npc50).map((c) => [c.name, c.id]));
const maps = Object.fromEntries(fs.readdirSync(path.join(ROOT, 'data/maps')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(ROOT, 'data/maps', f), 'utf8'))]));
const original = (id) => { for (const m of Object.values(maps)) { const n = (m.npcs || []).find((x) => x.id === id && !x.scene); if (n) return n; } return null; };
const dlgPath = path.join(ROOT, 'data/dialogue.json'), dlg = JSON.parse(fs.readFileSync(dlgPath, 'utf8'));
for (const k of Object.keys(dlg.lines)) if (k.startsWith('household.')) delete dlg.lines[k];
const touched = new Set();
for (const m of Object.values(maps)) if (m.homeScenes || (m.npcs || []).some((n) => n.scene)) { delete m.homeScenes; m.npcs = (m.npcs || []).filter((n) => !n.scene); for (const n of m.npcs) n.pages = (n.pages || []).filter((p) => !p.scene); touched.add(m.id); }
// 入口から、扉・人・調べる所のとなりへみんな歩いて行けるか（people＝立っている人）
function allReachable(m, people) {
  const block = new Set([...people, ...(m.events || [])].map((p) => p.x + ',' + p.y)), sp = m.spawns.default, seen = new Set(), q = [[sp.x, sp.y]];
  while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || m.collision[y]?.[x] !== '.' || (block.has(k) && !(x === sp.x && y === sp.y))) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  const near = (p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has((p.x + dx) + ',' + (p.y + dy)));
  return [...m.exits, ...people, ...(m.events || [])].every(near);
}
// 道をふさがない所を、部屋のまん中に近い順に選ぶ（扉・入口・調べる所のとなりは避ける。はじめは人どうし1マスあける）
function autoSpots(m, fixed, n) {
  if (!n) return [];
  const sp = m.spawns.default, avoid = [...m.exits, sp, ...(m.events || [])];
  const cx = (m.width - 1) / 2, cy = (m.height - 1) / 2 - 0.5, cand = [];
  for (let y = 1; y < m.height - 1; y++) for (let x = 1; x < m.width - 1; x++) if (m.collision[y][x] === '.' && !avoid.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1)) cand.push({ x, y });
  cand.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
  for (const gap of [2, 1]) {
    const got = [];
    for (const c of cand) {
      if (got.length >= n) break;
      const all = [...fixed, ...got];
      if (all.some((p) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) < gap)) continue;
      if (allReachable(m, [...all, c])) got.push(c);
    }
    if (got.length >= n) return got;
  }
  throw new Error(m.id + '：' + n + '人の立つ所が見つからない');
}
const report = [];
for (const [sid, p] of Object.entries(PLAN)) {
  const sc = S.scenes.find((s) => s.id === sid); if (!sc) throw new Error(sid + ' が無い');
  const m = maps[p.map || sc.homeMapCandidate]; if (!m) throw new Error(sid + ' の家が無い');
  const host = p.host ? m.npcs.find((n) => n.id === p.host) : null; if (p.host && !host) throw new Error(sid + ' の家の人 ' + p.host + ' が地図に無い');
  const party = (sc.partyRequires || []).slice();
  const names = sc.requiredPresent.filter((name) => !(PARTY_NAME[name] && party.includes(PARTY_NAME[name])));
  for (const name of names) if (!idOf[name]) throw new Error(sid + ' の ' + name + ' が名簿に無い');
  const guests = p.guests || names.filter((name) => idOf[name] !== p.host).map((name) => [name]);
  const guestIds = guests.map(([name]) => idOf[name]);
  for (const name of names) if (idOf[name] !== p.host && !guestIds.includes(idOf[name])) throw new Error(sid + '：' + name + ' がそろわない（話の途中を抜いて流さない）');
  const fixedNow = [...(m.npcs || []).filter((n) => !n.scene), ...guests.filter((g) => g[1] !== undefined).map((g) => ({ x: g[1], y: g[2] }))];
  const spots = autoSpots(m, fixedNow, guests.filter((g) => g[1] === undefined).length); let k = 0;
  const placed = guests.map((g) => (g[1] !== undefined ? { name: g[0], x: g[1], y: g[2], dir: g[3] } : { name: g[0], ...spots[k++] }));
  const all = [...placed, ...(host ? [host] : [])], gx = all.reduce((s, q) => s + q.x, 0) / all.length, gy = all.reduce((s, q) => s + q.y, 0) / all.length;
  for (const q of placed) if (!q.dir) { const dx = gx - q.x, dy = gy - q.y; q.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); } // みんなのまん中のほうを向く
  const key = 'household.' + sid;
  dlg.lines[key] = { lines: sc.lines.map(([who, , text]) => (PARTY_NAME[who] ? { member: PARTY_NAME[who], text } : { who, text, npc: idOf[who] })) /* npc：吹き出しを、その行を話す人から出す。仲間の行は member */, status: 'provisional', source: 'production/claude/scenario/家族とご近所の会話_v01.json ' + sid + '「' + sc.title + '」' };
  const page = { scene: sid, dialogue: key };
  m.homeScenes = [...(m.homeScenes || []), { id: sid, title: sc.title, ...(p.when ? { when: p.when } : {}), ...(party.length ? { party } : {}), notDuring: BUSY }];
  // しるし（2026-11-29）：まだ読んでいない話があると、家の人（いなければ最初の一人）の上に、イベントのしるしを1つだけ出す。読み終えると消える（押しつけず、気づけるように）
  const marked = { ...page, mark: true };
  // 家の人も、読み終えたあと（そろっている家にいるあいだ）は同じ話をもう一度。いつもの言葉（ニコの「お母さんは買い物」など）に戻すと、そろっている人と話が合わない（2026-11-29 STORY-HOUSEHOLD-TALK rev6）
  if (host) host.pages = [marked, { ...page, replay: true }, ...(host.pages || [])];
  for (const q of placed) {
    const id = idOf[q.name], o = original(id); if (!o) throw new Error(q.name + ' の元の立ち位置が無い');
    m.npcs = m.npcs || [];
    m.npcs.push({ id, sprite: o.sprite, ...(o.tone ? { tone: o.tone } : {}), ...(o.wantSprite ? { wantSprite: o.wantSprite } : {}), x: q.x, y: q.y, dir: q.dir, scene: sid, pages: [!host && q === placed[0] ? marked : page, { ...page, replay: true }] /* 読み終えたあと（家にいるあいだ）は、もう一度同じ話 */, note: `${q.name}（${sid}「${sc.title}」のあいだだけ、この家に来ている。元の立ち位置は ${o.x},${o.y} の地図のまま）` });
  }
  if (!allReachable(m, (m.npcs || []).filter((n) => !n.scene || n.scene === sid))) throw new Error(sid + '：そろうと道がふさがる');
  touched.add(m.id); report.push(`${sid} ${m.id}：${sc.lines.length}行・${placed.length + (host ? 1 : 0)}人${party.length ? '＋仲間 ' + party.join('・') : ''}`);
}
for (const id of touched) fs.writeFileSync(path.join(ROOT, 'data/maps', id + '.json'), JSON.stringify(maps[id], null, 2) + '\n');
fs.writeFileSync(dlgPath, JSON.stringify(dlg, null, 2) + '\n');
console.log(report.join('\n'));
