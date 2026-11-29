// 家族の会話（シナリオ室 家族とご近所の会話_v01、STORY-HOUSEHOLD-TALK-20261129。置き方はプロデュース室が A を採用）：
// 「家に入ったときの一場面」。その家にいるあいだだけ、そろう人（来客・店番の家族）が居間にいて、家の人か、そろった人に話しかけると会話が始まる。
// 出入りするだけでは始まらない。最後まで読んだら既読（seen.<話のID>。物語の条件・ほうび・ToDo には使わない）。家を出れば、みんな元の場所（店・通り）の人にもどる。
// 物語の騒ぎのあいだ（story.norn.meal があって story.norn.ended がまだ）は出さない。HH-F08 は、ニコの「るすばん」の話を聞いたあとだけ（母が帰ってきた話なので）。
// 地図には homeScenes（条件）と、scene の付いた人（そろう人。元の人と同じ id＝同じ固有の絵）を足す。言葉は dialogue.json の household.<ID>（表情は使わず、名前と文だけ）。
// 何度流しても同じ結果（前に足した scene の人・household. の言葉だけを入れかえる）。使い方：node tools/add-household-scenes.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(process.env.USERPROFILE || 'C:/Users/takhy', 'OneDrive/ドキュメント/ChatGPT/物語/production/claude/scenario/家族とご近所の会話_v01.json');
const S = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const BUSY = [{ flags: { 'story.norn.meal': true, 'story.norn.ended': false } }]; // 物語の騒ぎのあいだ
// いまある話（増やすときはここに足す）：host＝その家にもともといる人の id、guests＝[名前, x, y, 向き]
const PLAN = {
  'HH-F01': { map: 'norn-house-plaza-01', host: 'life-house04-resident', guests: [['マティルダ', 1, 3, 'down'], ['ティム', 5, 3, 'down'], ['エッダ', 5, 5, 'up']] },
  'HH-F08': { map: 'norn-house-plaza-07', host: 'life-house10-resident', when: { flags: { 'life.house10-resident': true } }, guests: [['イーダ', 1, 3, 'down'], ['ティム', 5, 3, 'down'], ['ディート', 5, 5, 'up']] }
};
const assets = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/assets.json'), 'utf8'));
const idOf = Object.fromEntries((assets.cast || []).filter((c) => c.npc50).map((c) => [c.name, c.id]));
const maps = Object.fromEntries(fs.readdirSync(path.join(ROOT, 'data/maps')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(ROOT, 'data/maps', f), 'utf8'))]));
const original = (id) => { for (const m of Object.values(maps)) { const n = (m.npcs || []).find((x) => x.id === id && !x.scene); if (n) return n; } return null; };
const dlgPath = path.join(ROOT, 'data/dialogue.json'), dlg = JSON.parse(fs.readFileSync(dlgPath, 'utf8'));
for (const k of Object.keys(dlg.lines)) if (k.startsWith('household.')) delete dlg.lines[k];
const touched = new Set();
for (const m of Object.values(maps)) if (m.homeScenes || (m.npcs || []).some((n) => n.scene)) { delete m.homeScenes; m.npcs = (m.npcs || []).filter((n) => !n.scene); for (const n of m.npcs) n.pages = (n.pages || []).filter((p) => !p.scene); touched.add(m.id); }
const report = [];
for (const [sid, p] of Object.entries(PLAN)) {
  const sc = S.scenes.find((s) => s.id === sid), m = maps[p.map]; if (!sc || !m) throw new Error(sid + ' が無い');
  const host = m.npcs.find((n) => n.id === p.host); if (!host) throw new Error(sid + ' の家の人 ' + p.host + ' が地図に無い');
  const ids = sc.requiredPresent.map((name) => { const id = idOf[name]; if (!id) throw new Error(sid + ' の ' + name + ' が名簿に無い'); return id; });
  const guestIds = p.guests.map(([name]) => idOf[name]);
  for (const id of ids) if (id !== p.host && !guestIds.includes(id)) throw new Error(sid + '：' + id + ' がそろわない（話の途中を抜いて流さない）');
  const key = 'household.' + sid;
  dlg.lines[key] = { lines: sc.lines.map(([who, , text]) => ({ who, text, npc: idOf[who] })) /* npc：吹き出しを、その行を話す人から出す */, status: 'provisional', source: 'production/claude/scenario/家族とご近所の会話_v01.json ' + sid + '「' + sc.title + '」' };
  const page = { scene: sid, dialogue: key };
  m.homeScenes = [...(m.homeScenes || []), { id: sid, title: sc.title, ...(p.when ? { when: p.when } : {}), notDuring: BUSY }];
  host.pages = [page, ...(host.pages || [])];
  for (const [name, x, y, dir] of p.guests) {
    const id = idOf[name], o = original(id); if (!o) throw new Error(name + ' の元の立ち位置が無い');
    m.npcs.push({ id, sprite: o.sprite, ...(o.tone ? { tone: o.tone } : {}), ...(o.wantSprite ? { wantSprite: o.wantSprite } : {}), x, y, dir, scene: sid, pages: [page], note: `${name}（${sid}「${sc.title}」のあいだだけ、この家に来ている。元の立ち位置は ${o.x},${o.y} の地図のまま）` });
  }
  touched.add(m.id); report.push(`${sid} ${m.id}：${sc.lines.length}行・${ids.length}人`);
}
for (const id of touched) fs.writeFileSync(path.join(ROOT, 'data/maps', id + '.json'), JSON.stringify(maps[id], null, 2) + '\n');
fs.writeFileSync(dlgPath, JSON.stringify(dlg, null, 2) + '\n');
console.log(report.join('\n'));
