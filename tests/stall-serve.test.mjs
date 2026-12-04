// 屋台の手伝い（物語用）の決まり。2026-12-05 サニーの遊び方に作り直し：3人から選んで渡す・豚と鳥が時間でたまる・紙を巻かない
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newStall, tick, take, select, flavor, putBack, serve, whyNot, matches, guide, cueOf, orderText, STORY_ORDERS, GUIDED, SEATS, STOCK_MAX, REFILL_MS, START_STOCK, TUTOR } from '../src/core/stall-serve.js';

const it = (meat, flavor) => ({ meat, flavor });

test('注文の読み方：肉と味ごとにまとめる', () => {
  assert.equal(orderText([it('pork', 'sauce'), it('pork', 'sauce'), it('chicken', 'salt')]), '豚のタレ二本、鳥の塩一本');
  assert.equal(orderText([it('pork', 'salt')]), '豚の塩一本');
  assert.equal(STORY_ORDERS.length, 6);
  assert.ok(STORY_ORDERS.some((o) => o.some((x) => x.meat === 'pork') && o.some((x) => x.meat === 'chicken')), '後半は豚と鳥が混ざる');
});

test('最初の1人は見本（1人だけ並ぶ）。渡したら3人まで並び、どの人にも渡せる', () => {
  const s = newStall();
  assert.equal(s.seats.length, GUIDED); assert.equal(guide(s), TUTOR[0]);
  assert.equal(cueOf(s), 'pork');
  take(s, 'pork'); assert.equal(cueOf(s), 'salt');
  flavor(s, 'salt'); assert.equal(cueOf(s), 'seat'); assert.equal(guide(s), TUTOR[1]);
  assert.ok(serve(s, 0));
  assert.equal(s.seats.length, SEATS); assert.equal(guide(s), ''); assert.equal(cueOf(s), '');
  /* 3人目（豚のタレ一本・鳥の塩一本ではなく、並んだ順の3番目）に先に渡せる */
  const third = s.orders[s.seats[2]];
  for (const x of third) { while (s.stock[x.meat] <= 0) tick(s, REFILL_MS); take(s, x.meat); flavor(s, x.flavor); }
  assert.ok(matches(s, 2)); assert.ok(!matches(s, 0));
  assert.ok(serve(s, 2)); assert.equal(s.served, 2); assert.equal(s.seats.length, SEATS, '空いた席に次の人');
});

test('焼き台：時間で豚と鳥がかわりばんこにたまる。いっぱいならたまらない。取るとへり、戻すと戻る', () => {
  const s = newStall();
  assert.deepEqual(s.stock, START_STOCK);
  tick(s, REFILL_MS); tick(s, REFILL_MS);
  assert.equal(s.stock.pork + s.stock.chicken, START_STOCK.pork + START_STOCK.chicken + 2);
  tick(s, REFILL_MS * 20); assert.equal(s.stock.pork, STOCK_MAX); assert.equal(s.stock.chicken, STOCK_MAX);
  take(s, 'pork'); assert.equal(s.stock.pork, STOCK_MAX - 1);
  putBack(s); assert.equal(s.stock.pork, STOCK_MAX); assert.equal(s.hand.length, 0);
  const e = newStall(); e.stock.chicken = 0;
  assert.equal(take(e, 'chicken'), false); assert.match(e.msg, /まだ焼けていない/);
});

test('まちがいは短い理由を出し、渡さない（肉ちがい・味ちがい・本数・味なし）', () => {
  const s = newStall([[it('pork', 'sauce'), it('chicken', 'salt')]]);
  s.stock = { pork: 4, chicken: 4 };
  take(s, 'pork'); assert.match(whyNot(s, 0), /足りない/);
  take(s, 'pork'); assert.match(whyNot(s, 0), /串の数がちがう/, '肉のちがいを、味より先に言う');
  flavor(s, 'sauce'); flavor(s, 'salt'); assert.match(whyNot(s, 0), /串の数がちがう/);
  assert.equal(serve(s, 0), false); assert.equal(s.mistakes, 1);
  s.sel = s.hand.findIndex((k) => k.flavor === 'salt'); putBack(s); take(s, 'chicken'); flavor(s, 'sauce'); assert.match(whyNot(s, 0), /味がちがう/);
  flavor(s, 'salt'); assert.equal(whyNot(s, 0), ''); assert.ok(serve(s, 0)); assert.equal(s.done, true);
});

test('6人全員に渡すと終わる（作れる人から選んで渡す）', () => {
  const s = newStall();
  for (let guard = 0; !s.done && guard < 200; guard++) {
    const seat = s.seats.findIndex((oi) => s.orders[oi].every((x, _, o) => s.stock[x.meat] >= o.filter((y) => y.meat === x.meat).length));
    if (seat < 0) { tick(s, REFILL_MS); continue; }
    for (const x of s.orders[s.seats[seat]]) { take(s, x.meat); flavor(s, x.flavor); }
    assert.ok(serve(s, seat), whyNot(s, seat));
  }
  assert.equal(s.done, true); assert.equal(s.served, 6); assert.equal(s.mistakes, 0);
});

test('画面：紙を巻く手順は無い。お客さんを押して渡す・焼き台の豚と鳥・時間で伸びる棒', () => {
  const ui = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8');
  assert.ok(!/\bwrap\(|紙を巻く/.test(ui.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), '紙を巻く手順を出さない');
  assert.ok(ui.includes('data-seat="${i}"')); assert.ok(ui.includes('class="yt-refill"')); assert.ok(ui.includes('setInterval(loop, 100)'));
  assert.ok(ui.includes('skewer_${meat}_just.webp') && ui.includes('flavor_${fl}.webp'));
});

test('画面：手元の札（豚・味なし）は1行で、串の絵に重ならない', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /#yatai \.yt-sk em \{[^}]*white-space: nowrap/);
  assert.ok(!html.includes('#yatai .yt-sk { height: 70px; width: 56px; }'), '狭い幅だと割れる');
});

test('画面：注文の串の下に肉の札（味の色：タレ＝茶・塩＝白）。絵だけでは見分けられない', () => {
  const ui = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('<span class="yt-wi ${x.flavor}">${stick(x.meat, x.flavor)}<i>${MEAT_NAME[x.meat]}</i></span>'));
  assert.match(html, /#yatai \.yt-wi\.sauce i \{[^}]*background: #7a3a1a/); assert.match(html, /#yatai \.yt-wi\.salt i \{[^}]*background: #fff/);
  assert.ok(!/#yatai \.yt-want \{ height: \d+px; \}/.test(html), '高さを決めると札が切れる');
});

test('画面：手元が空のときは「手元 0本」を出さない（「手元：まだ無い」と二重）', () => {
  const ui = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('${c.total ? `<div class="yt-count">手元 ${c.total}本'));
});
