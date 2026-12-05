// クエストの手記（2026-11-30）：メインは物語の旗の進みで目当てが変わる。サブは短編と本の謎の状態から。旗はどれも実在する
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { questList } from '../src/core/quests.js';

const Q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
const M = JSON.parse(readFileSync(new URL('../data/mysteries.json', import.meta.url), 'utf8'));
const B = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8'));

test('メイン：はじめは最初の目当て、旗が進むと次の目当てとすんだことが増え、最後は「ここまで」', () => {
  let main = questList({}, Q, [], []).find((q) => q.kind === 'main');
  assert.equal(main.state, 'todo'); assert.equal(main.goal, Q.main.steps[0].goal); assert.equal(main.done.length, 0);
  main = questList({ 'story.norn.meal': true, 'story.norn.alarm': true }, Q, [], []).find((q) => q.kind === 'main');
  assert.equal(main.state, 'doing'); assert.equal(main.goal, Q.main.steps[2].goal); assert.equal(main.done.length, 2);
  const all = Object.fromEntries(Q.main.steps.flatMap((s) => [s.flag, ...(s.all || [])]).map((k) => [k, true])); /* どの順でもよい段（all）は、その旗が全部そろって済み */
  main = questList(all, Q, [], []).find((q) => q.kind === 'main');
  assert.equal(main.state, 'done'); assert.equal(main.done.length, Q.main.steps.length);
});

test('サブ：短編と本の謎が並び、解けた本は「すんだ」', () => {
  const subs = questList({ 'book.observe.solved': true, 'book.observe.heard.w1': true }, Q, M.cases, B.books).filter((q) => q.kind === 'sub');
  assert.equal(subs.length, M.cases.filter((c) => !c.story && c.shelf !== false).length + B.books.length); /* 本棚から外した短編（shelf: false）も出さない（2026-12-05） */ /* 物語の中の推理（story: true）はサブにしない（2026-12-01） */
  assert.equal(subs.find((q) => q.id === 'book:observe').state, 'done');
  assert.equal(subs.find((q) => q.id === 'book:sorting').state, 'todo');
  assert.ok(!subs.some((q) => q.id === 'case:lantern')); /* 返し忘れた灯りは外した（2026-12-05 サニー「１はなしで」） */
});

test('メインの旗は、どれも地図のどこかで立てられる', () => {
  const set = new Set();
  for (const f of readdirSync(new URL('../data/maps/', import.meta.url))) {
    const m = JSON.parse(readFileSync(new URL('../data/maps/' + f, import.meta.url), 'utf8'));
    for (const e of [...(m.events || []), ...(m.npcs || [])]) for (const p of e.pages || []) for (const [k, v] of Object.entries(p.set?.flags || {})) if (v === true) set.add(k);
    for (const e of m.encounters || []) for (const [k, v] of Object.entries(e.win || {})) if (v === true) set.add(k); /* 見えている敵に勝って立つ旗（通せんぼの魔獣。2026-12-06） */
  }
  for (const s of Q.main.steps) assert.ok(set.has(s.flag), s.flag);
});

test('物語の推理「エルゼはどこへ」は、手掛かりがそろうまで答えられない（answerWhenReady。2026-12-01 シナリオ室の確認 CH1-REASON-01）', () => {
  const c = M.cases.find((x) => x.id === 'norn-elze');
  assert.equal(c.answerWhenReady, true);
  assert.ok(!M.cases.find((x) => x.id === 'lantern').answerWhenReady, '灯りの短編は今まで通り');
});

test('手記：聞きこみの段（ルッツ・ヘルガ・盆の確かめ）はどの順でもよく、そろった数を出す。全部で済み（2026-12-01）', async () => {
  const { stepGoal, stepDone } = await import('../src/core/quests.js');
  const s = Q.main.steps.find((x) => x.all);
  assert.ok(s && s.all.length === 3);
  assert.match(stepGoal(s, { 'mys.norn-elze.clue.tray': true }), /（1／3）$/);
  assert.equal(stepDone(s, { 'story.norn.merchant': true, 'mys.norn-elze.clue.tray': true }), false);
  assert.equal(stepDone(s, Object.fromEntries(s.all.map((k) => [k, true]))), true);
  const base = { 'story.norn.meal': true, 'story.norn.alarm': true, 'story.norn.saved': true, 'story.norn.asked': true, 'story.norn.cloth': true, 'mys.norn-elze.clue.tray': true };
  const main = questList(base, Q, [], []).find((q) => q.kind === 'main');
  assert.equal(main.goal, s.goal + '（1／3）'); /* 先に盆を確かめても、手記はこの段のまま */
});

test('手記：短編の札にも本棚と同じ絵（thumb か、調べた物の最初の絵。2026-12-03）', () => {
  const c = { ...M.cases.find((x) => x.id === 'lantern'), shelf: undefined }; /* 本棚から外した短編でも、絵の決まりは同じ */
  const q = questList({}, Q, [c], []).find((x) => x.id === 'case:lantern');
  const want = c.thumb || Object.values(c.images || {})[0];
  assert.ok(want, '灯りの短編に絵がある');
  assert.equal(q.thumb, want.replace(/\.webp$/, '.thumb.webp')); // 小さく縮めた絵（2026-12-05）
  assert.ok(existsSync(new URL('../' + want, import.meta.url)), want);
});
