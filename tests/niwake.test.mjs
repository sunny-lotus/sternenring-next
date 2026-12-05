// ミニゲーム帳「荷分け」（2026-12-01 サニー「もっと、ミニゲームやりたい」）：描画に依存しない決まり
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MARKS, makeCrate, crateScore, rankOf, tierOf, ottoSay, TUT_CRATES, COACH } from '../src/ui/niwake.js';
import { simulate } from '../tools/sim-niwake.mjs';

const seq = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

test('箱：印は3つのどれか。はじめの8秒はふつうの箱だけ、そのあと重い箱 約15%・急ぎ 約12%', () => {
  const r = seq(5); for (let i = 0; i < 200; i++) { const c = makeCrate(r, 3000); assert.ok(MARKS.includes(c.mark)); assert.equal(c.kind, ''); assert.equal(c.left, 1); }
  let heavy = 0, rush = 0; for (let i = 0; i < 4000; i++) { const c = makeCrate(r, 20000); if (c.kind === 'heavy') { heavy++; assert.equal(c.left, 2); } else if (c.kind === 'rush') rush++; }
  assert.ok(heavy > 480 && heavy < 720, 'heavy ' + heavy); assert.ok(rush > 360 && rush < 600, 'rush ' + rush);
});

test('点：ふつう100・重い箱250・急ぎは間に合えば200。続けると1割ずつ（6つ目まで）', () => {
  assert.equal(crateScore('', 1, false), 100); assert.equal(crateScore('heavy', 1, false), 250);
  assert.equal(crateScore('rush', 1, true), 200); assert.equal(crateScore('rush', 1, false), 100);
  assert.equal(crateScore('', 3, false), 120); assert.equal(crateScore('', 6, false), 150); assert.equal(crateScore('', 30, false), 150);
});

test('格とオットーのひとことは同じ目安（8000・14000）。ゆっくりでも見習い、速い人は名人に届く', () => {
  for (const sc of [0, 7999, 8000, 13999, 14000, 30000]) { assert.equal(tierOf(sc), ['見習い', '一人前', '荷分けの名人'].indexOf(rankOf(sc)) + 1); assert.equal(rankOf(sc) === '荷分けの名人', ottoSay(sc) === '倉庫ごとまかせたいくらいだ'); }
  const mid = (ms, miss) => Array.from({ length: 60 }, (_, i) => simulate(ms, miss, i + 1).score).sort((a, b) => a - b)[30];
  assert.equal(rankOf(mid(1200, 0.1)), '見習い'); assert.equal(rankOf(mid(800, 0.07)), '一人前'); assert.equal(rankOf(mid(520, 0.05)), '荷分けの名人');
});

test('ライオンと練習：決まった5箱（重い箱を1つふくむ）。言葉はライオンの話し方', () => {
  assert.equal(TUT_CRATES.length, 5); assert.equal(TUT_CRATES.filter((c) => c.kind === 'heavy').length, 1);
  for (const t of Object.values(COACH)) assert.match(t, /[ねよ]！?$|だよ$|2倍だよ$/);
});

test('本棚のミニゲーム帳に荷分けがあり、絵（荷車のそばの通り）と格が出る。画面の決まり', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("id: 'niwake', title: '荷分け'") && main.includes("thumb: 'assets/backdrops/novel/bg_cart_street.webp'") && main.includes('niwake.isOpen()'));
  for (const r of ['#niwake .nw-card {', '#niwake .nw-shelves button {', '#niwake .nw-ladder {', '@media (max-height: 420px) { #niwake .nw-card']) assert.ok(html.includes(r), r);
  const src = readFileSync(new URL('../src/ui/niwake.js', import.meta.url), 'utf8');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), '絵文字を使わない');
});

test('荷分けも屋台と同じ作り（2026-12-02）：はじめ！・ここから大いそがし！・そこまで！の合図、後半は重い箱と急ぎが増える、はじめの頁は絵つきの手順', async () => {
  const { BUSY_AT } = await import('../src/ui/niwake.js'); assert.equal(BUSY_AT, 30000);
  const r = seq(9); let a = 0, b = 0; for (let i = 0; i < 4000; i++) { if (makeCrate(r, 20000).kind) a++; if (makeCrate(r, 50000).kind) b++; }
  assert.ok(b > a * 1.3, a + ' → ' + b);
  const src = readFileSync(new URL('../src/ui/niwake.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const k of ["banner: tut ? '' : 'はじめ！'", "G.banner = 'ここから大いそがし！'", "G.over = 900; G.banner = 'そこまで！'", '<ol class="nw-steps">', "|| G.over > 0) return;"]) assert.ok(src.includes(k), k);
  for (const k of ['#niwake .nw-banner {', '#niwake .nw-steps {']) assert.ok(html.includes(k), k);
});

test('広い画面（PC）では、荷分けと屋台の札が大きくなる（スマホ横は変えない）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('@media (min-width: 1100px) and (min-height: 620px) { #niwake .nw-card { zoom: 1.5; } }'));
});

test('荷分けの結果の頁も絵で：格のはしご（3段）・オットーの顔つきの吹き出し（2026-12-02）', () => {
  const src = readFileSync(new URL('../src/ui/niwake.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(src.includes('<ol class="nw-ladder"') && src.includes('<div class="nw-says"><span class="face"') && !src.includes('<p><b>オットー</b>「'));
  for (const k of ['#niwake .nw-ladder {', '#niwake .nw-says {', 'assets/portraits/otto/body.png) -98px -17px']) assert.ok(html.includes(k), k);
});

test('荷分けのむずかしさ（2026-12-02）：やさしいは前半ふつうの箱だけ、むずかしいは早くから特別な箱が多い。ふつうは前と同じ', async () => {
  const { levelCfg, LEVEL_NAME, BUSY_AT, RUSH_MS, STUN_MS } = await import('../src/ui/niwake.js');
  assert.deepEqual(Object.keys(LEVEL_NAME), ['easy', 'normal', 'hard']);
  assert.deepEqual(levelCfg('normal'), { from: 8000, a: [0.15, 0.27], b: [0.22, 0.42], rushMs: RUSH_MS, stun: STUN_MS });
  const count = (lv, t) => { const r = seq(5); let n = 0; for (let i = 0; i < 3000; i++) if (makeCrate(r, t, lv).kind) n++; return n; };
  assert.equal(count('easy', 20000), 0); assert.ok(count('easy', BUSY_AT + 5000) > 0);
  assert.ok(count('hard', 5000) > 0 && count('normal', 5000) === 0);
  assert.ok(count('hard', 50000) > count('normal', 50000) && count('normal', 50000) > count('easy', 50000));
  const src = readFileSync(new URL('../src/ui/niwake.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const k of ["BEST_KEY + '-' + pickLevel()", "(firstTime() ? '' : levelRow()) + `<div class=\"nw-foot\">", "b.hasAttribute('data-lv')"]) assert.ok(src.includes(k), k);
  assert.ok(main.includes("['', '-easy', '-hard'].map((k) => Number(record.store[NIWAKE_BEST + k] || 0) || 0)"));
});

test('荷分けの本番：オットーが顔つきの吹き出しで声をかける（はじめ・重い箱・急ぎ・連続・後半・まちがい・あと少し）', async () => {
  const { OTTO } = await import('../src/ui/niwake.js');
  assert.deepEqual(Object.keys(OTTO), ['start', 'heavy', 'rush', 'combo', 'busy', 'wrong', 'last']);
  const src = readFileSync(new URL('../src/ui/niwake.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const k of ["otto('start', 1800)", "otto('wrong', 1500)", "otto('busy')", "otto('last')", '<div class="nw-says nw-cheer${G.otto ? \'\' : \' off\'}">', 'if (!G || tut) return;']) assert.ok(src.includes(k), k);
  assert.ok(html.includes('#niwake .nw-cheer.off { visibility: hidden; }'));
});

test('格のはしご：いまの段の札は、となりの矢印にかからないよう左右をあける（屋台・荷分け）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const k of ['#niwake .nw-ladder li.now { margin: 0 10px;']) assert.ok(html.includes(k), k);
});

test('結果の頁：次の段まで あと何点かを線で見せる（いちばん上の段では出さない）', async () => {
  const { nextRank, nextBar } = await import('../src/ui/niwake.js');
  assert.deepEqual(nextRank(2000), { name: '一人前', left: 6000, part: 0.25 });
  assert.deepEqual(nextRank(11000), { name: '荷分けの名人', left: 3000, part: 0.5 });
  assert.equal(nextRank(14000), null); assert.equal(nextBar(null, 'x'), '');
  assert.deepEqual(nextRank(2700, [2700, 5200], ['一人前', '屋台の名人']), { name: '屋台の名人', left: 2500, part: 0 });
  assert.ok(nextBar(nextRank(2000), 'nw-next').includes('一人前まで あと <b>6000</b> 点') && nextBar(nextRank(2000), 'nw-next').includes('width:25%'));
});

test('次の段までの線は、左からのびる（動きをおさえる設定では止まる）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('@keyframes next-fill {') && html.includes('body.calm #niwake .nw-next .bar i { animation: none; }'));
});

test('「いちばんの記録！」は、はんこ（屋台・荷分け。動きをおさえる設定では止まる）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#niwake .nw-new { display: inline-block;') && html.includes('@keyframes new-stamp {'));
  assert.ok(!html.includes('#niwake .nw-new { color: #a5462c; }') && !html.includes('#kushi .kb-new { color: #a8321e;'));
});

test('むずかしさのボタンの下に、そのむずかしさのいちばんの記録（屋台・荷分け）', () => {
  for (const f of ['../src/ui/niwake.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.ok(src.includes("const bestOf = (k) => { try { return Number(store?.getItem(BEST_KEY + (k === 'normal' ? '' : '-' + k)) || 0) || 0; }") && src.includes('${bestOf(k) ? `<small>${bestOf(k)}</small>` : \'\'}'), f);
  }
});

test('はじめの頁：いちばんの記録は、むずかしさのボタンの下にだけ出す（説明の行にはくり返さない）', () => {
  for (const f of ['../src/ui/niwake.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.ok(!src.includes('いちばんの記録 <b>${best()}</b> 点'), f);
  }
});

test('荷分けのはじめの頁のキーの案内：←→ はむずかしさ（はじめの頁で ←→ を押すとむずかしさが変わるので）', () => {
  const src = readFileSync(new URL('../src/ui/niwake.js', import.meta.url), 'utf8');
  assert.ok(src.includes("<p class=\"nw-keys\">${firstTime() ? '' : '←→ でむずかしさ・'}Enter で${firstTime() ? 'ライオンと練習' : 'はじめる'}・Esc で閉じる（遊ぶ時は ← ↓ → か 1 2 3 で棚）</p>"), 'はじめては「ライオンと練習」（2026-12-05）');
  assert.ok(src.includes("if (scene === 'title' && firstTime()) { tut = true; tutDone = false; } start();"), 'はじめては Enter でも練習');
});

// 2026-12-05 キュー768：ほかの本の画面も屋台と同じ本の見た目に
test('荷分けの札：美術室の紙・革のふちに金の線・しおり（遊んでいる間はしおりを出さない）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('url(assets/ui/book/paper.webp) center / 512px, #f3e7cc; border-radius: 4px 10px 10px 4px; box-shadow: 0 0 0 6px #5a2e1f, 0 0 0 7px rgba(214,170,96,.55)'));
  assert.ok(h.includes('#niwake .nw-card::after { content: \'\'; position: absolute; top: 0; right: 26px;'));
  assert.ok(h.includes('#niwake .nw-card:has(.nw-lane)::after { display: none; }'));
});
