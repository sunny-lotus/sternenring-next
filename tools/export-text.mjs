// ゲームに入っている文（会話・語り・ミステリーページ・手記・ミニゲームの言葉）を、読んで確かめられる1つの Markdown に書き出す。
// 2026-12-01 サニー「会話などのテキストを1回起こして、chatgptに変なところがないか確認してもらってシナリオ室に」。
// ゲームのデータは変えない（読むだけ）。使い方：node tools/export-text.mjs [書き出し先.md]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as kushi from '../src/ui/kushiyaki.js';
import * as niwake from '../src/ui/niwake.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = (p) => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
const D = J('data/dialogue.json').lines, P = J('data/prologue.json'), B = J('data/books.json').books, M = J('data/mysteries.json').cases, Q = J('data/quests.json');
const out = [];
const linesOf = (v) => (Array.isArray(v) ? v : v && Array.isArray(v.lines) ? v.lines : v && Array.isArray(v.pick) ? v.pick.flatMap((p) => (p && p.say) || (Array.isArray(p) ? p : [p])) : v ? [v] : []);
const lineText = (l) => {
  if (typeof l === 'string') return '　' + l;
  if (!l || typeof l.text !== 'string') return null;
  const tags = [l.face && l.actor ? '顔:' + l.face : '', l.mini ? 'ミニゲーム:' + l.mini : '', l.choose ? '選ぶ:' + l.choose.map((c) => c.label).join('／') : '', l.then ? '→' + l.then : '', l.go ? '→つづき ' + l.go : ''].filter(Boolean).join('・');
  return (l.who ? `**${l.who}**「${l.text}」` : '　' + l.text) + (tags ? `　〔${tags}〕` : '');
};
const scene = (key) => {
  const v = D[key]; if (v === undefined) return;
  out.push(`### ${key}${v && v.title ? '　' + v.title : ''}${v && v.status ? '（' + v.status + '）' : ''}`);
  for (const l of linesOf(v)) { const t = lineText(l); if (t) out.push('- ' + t); }
  out.push('');
};

out.push('# シュテルネンリング NEXT　ゲームに入っている文の書き出し', '', `書き出した日：${new Date().toISOString().slice(0, 10)}／道具 tools/export-text.mjs（ゲームのデータを読むだけ）`, '',
  '見方：`### 会話のキー　題` の下に、出る順に行をならべた。**名前**「言葉」＝せりふ、名前なし＝地の文。〔〕は演出の印（顔・ミニゲーム・つづき）。', '');

out.push('## 1. 第1章　物語の順', '', '### はじまりの語り（data/prologue.json）');
for (const l of P.lines) out.push('- 　' + l.text);
out.push('');
const CH1 = ['story.norn.1-3', 'story.norn.4', 'story.norn.5', 'story.norn.6a', 'story.norn.3-book', 'mystery.norn-elze.ending', 'story.norn.6c-7', 'story.norn.go-west', 'story.norn.gate',
  'story.erde.1', 'story.erde.2', 'story.erde.2b', 'story.erde.4', 'story.erde.5', 'story.erde.6b', 'story.erde.7', 'story.norn.back', 'story.norn.8', 'story.norn.help-again'];
for (const k of CH1) scene(k);
out.push('### 第1章の、町を歩いて聞く時の会話（ミステリーページの外）', '');
for (const k of ['story.norn.6m', 'story.norn.6b', 'story.norn.6c-cloth', 'story.norn.3-alley', 'story.norn.6c-tray', 'story.norn.wait', 'story.norn.alley', 'mystery.norn-elze.generic', 'mystery.norn-elze.wrong-plaza', 'mystery.norn-elze.wrong-inn']) scene(k);

out.push('## 2. ミステリーページ（data/books.json）', '');
for (const b of B) {
  out.push(`### ${b.title}（${b.id}${b.story ? '・物語の本' : ''}・${b.status || ''}）`, `- **${b.opening.who}**「${b.opening.text}」`);
  if (b.rule) out.push('- 決まり：' + b.rule);
  for (const w of b.witnesses) out.push(`- **${w.who}**「${w.text}」`);
  out.push('- 特徴：' + Object.values(b.traits).map((t) => t.label).join('／'), '- まちがい：' + b.wrong, '- 話が足りない：' + b.needMore, ...b.hints.map((h, i) => `- ヒント${i + 1}：${h}`), `- 解けた：**${b.ending.who}**「${b.ending.text}」`);
  if (b.skill) out.push(`- 覚える心得：${b.skill.name}（${b.skill.learning}）`);
  out.push('');
}

out.push('## 3. ミニゲームの言葉', '', '### 串焼き屋の屋台（src/ui/kushiyaki.js）', '- ライオンの説明の頁：「' + kushi.BRIEF.hello + '」／' + kushi.BRIEF.rule, ...kushi.BRIEF.steps.map((t, i) => `- 手順${i + 1}：${t}`), '- コツ：' + kushi.BRIEF.tip, '- 練習のあと：「' + kushi.BRIEF.ready + '」',
  ...Object.entries(kushi.COACH.lion).map(([k, t]) => `- ライオンの練習（${k}）：「${t}」`), ...Object.entries(kushi.ELZE).map(([k, t]) => `- 本番のエルゼ（${k}）：「${t}」`),
  `- 終わりのエルゼ：「${kushi.endSay(false)}」／「${kushi.endSay(true)}」`, ...[0, 1800, 3500].map((sc) => `- 結果のオットー（${kushi.rankOf(sc)}）：「${kushi.ottoSay(sc)}」`), '',
  '### 荷分け（src/ui/niwake.js）', ...Object.entries(niwake.COACH).map(([k, t]) => `- ライオン（${k}）：「${t}」`), ...[0, 8000, 14000].map((sc) => `- 結果のオットー（${niwake.rankOf(sc)}）：「${niwake.ottoSay(sc)}」`), '');

out.push('## 4. 手記（data/quests.json）', '');
const walk = (o, pre) => { if (Array.isArray(o)) o.forEach((x) => walk(x, pre)); else if (o && typeof o === 'object') { if (typeof o.goal === 'string' || typeof o.done === 'string') out.push(`- ${o.flag || o.id || ''}：行き先「${o.goal || ''}」／済んだ時「${o.done || ''}」`); for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') walk(v, k); else if (k === 'title' && typeof v === 'string') out.push(`### ${v}`); } };
walk(Q, '');
out.push('');

out.push('## 5. 推理の短編（data/mysteries.json）', '');
for (const c of M) {
  out.push(`### ${c.title}（${c.id}）`, '- 問い：' + c.question, ...c.clues.map((x) => `- 手掛かり「${x.name}」：${String(x.text).replace(/\n/g, '／')}`));
  for (const q of c.questions) out.push(`- 問「${q.prompt}」：` + q.options.map((o) => (o.ok ? '◎' : '') + o.label).join('／'));
  out.push('');
}

out.push('## 6. そのほかの会話（町の人・調べる・短編など。キーの順）', '');
const done = new Set([...CH1, 'story.norn.6m', 'story.norn.6b', 'story.norn.6c-cloth', 'story.norn.3-alley', 'story.norn.6c-tray', 'story.norn.wait', 'story.norn.alley', 'mystery.norn-elze.generic', 'mystery.norn-elze.wrong-plaza', 'mystery.norn-elze.wrong-inn']);
for (const k of Object.keys(D).sort()) if (!done.has(k)) scene(k);

const dst = process.argv[2] || path.join(root, 'text-export.md');
writeFileSync(dst, out.join('\n') + '\n', 'utf8');
console.log('書き出し', dst, out.length, '行', Object.keys(D).length, '会話');
