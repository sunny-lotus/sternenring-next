// 店の作業室で「調べる」と出る文（シナリオ室 作業室の調べる文_v01、STORY-WORKROOM-EXAMINE-20261129。provisional）。2026-11-29
// 8室の家具2つずつ、16の地の文。家具の前から調べると出る。何度調べても同じ文（既読・ほうび・旗は無し）。物語のロック中は、いつものロックの決まりが先。
// 調べる所は、その家具のマスのうち、入口から歩いて行けるマスのとなりにあるもの（なるべく家具の手前＝下から）。
// 何度流しても同じ結果（前に足した workroom の出来事・workroom. の言葉だけを入れかえる）。使い方：node tools/add-workroom-examine.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(process.env.USERPROFILE || 'C:/Users/takhy', 'OneDrive/ドキュメント/ChatGPT/物語/production/claude/scenario/作業室の調べる文_v01.json');
const S = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const dlgPath = path.join(ROOT, 'data/dialogue.json'), dlg = JSON.parse(fs.readFileSync(dlgPath, 'utf8'));
for (const k of Object.keys(dlg.lines)) if (k.startsWith('workroom.')) delete dlg.lines[k];
const maps = {}, load = (id) => (maps[id] ||= JSON.parse(fs.readFileSync(path.join(ROOT, 'data/maps', id + '.json'), 'utf8')));
const fresh = new Set();
const report = [];
for (const e of S.entries) {
  const m = load(e.map);
  if (!fresh.has(m.id)) { m.events = (m.events || []).filter((x) => !x.workroom); fresh.add(m.id); }
  const items = m.stage.layers.flatMap((L) => L.items).filter((it) => it.asset === e.asset);
  if (!items.length) throw new Error(`${e.id}：${m.id} に ${e.asset} が無い`);
  // 入口から歩いて行けるマス
  const block = new Set([...(m.npcs || []), ...(m.events || [])].map((p) => p.x + ',' + p.y)), sp = m.spawns.default, seen = new Set(), q = [[sp.x, sp.y]];
  while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || m.collision[y]?.[x] !== '.' || (block.has(k) && !(x === sp.x && y === sp.y))) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  let at = null;
  for (const it of items) {
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) { // 手前（下）から調べられる所を先に
      for (let x = it.x; x < it.x + (it.w || 1) && !at; x++) for (let y = it.y; y < it.y + (it.h || 1) && !at; y++) {
        if (block.has(x + ',' + y)) continue;
        if (seen.has((x + dx) + ',' + (y + dy))) at = { x, y };
      }
      if (at) break;
    }
    if (at) break;
  }
  if (!at) throw new Error(`${e.id}：${m.id} の ${e.furniture} の前に行けない`);
  const key = 'workroom.' + e.id;
  dlg.lines[key] = { lines: [{ text: e.text }], status: 'provisional', source: 'production/claude/scenario/作業室の調べる文_v01.json ' + e.id + '（' + e.furniture + '）' };
  m.events.push({ id: 'wr-' + e.id.toLowerCase(), x: at.x, y: at.y, trigger: 'examine', workroom: true, pages: [{ dialogue: key }], note: e.furniture + '（' + e.id + '）' });
  report.push(`${e.id} ${m.id} ${e.furniture} @${at.x},${at.y}`);
}
for (const m of Object.values(maps)) fs.writeFileSync(path.join(ROOT, 'data/maps', m.id + '.json'), JSON.stringify(m, null, 2) + '\n');
fs.writeFileSync(dlgPath, JSON.stringify(dlg, null, 2) + '\n');
console.log(report.join('\n'));
