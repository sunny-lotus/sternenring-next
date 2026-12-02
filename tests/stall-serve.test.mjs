// 屋台の手伝い（物語用。2026-12-02 orders/DEV-CH1-OPENING-STALL-20261202）の決まり
import test from 'node:test';
import assert from 'node:assert/strict';
import { newStall, take, select, flavor, putBack, wrap, serve, whyNot, guide, orderText, front, STORY_ORDERS, GUIDED } from '../src/core/stall-serve.js';

test('注文の読み方と、物語の6注文（はじめは一つの味、後半は混ざる）', () => {
  assert.equal(orderText({ sauce: 2, salt: 1 }), 'タレ二本、塩一本');
  assert.equal(orderText({ sauce: 0, salt: 1 }), '塩一本');
  assert.equal(STORY_ORDERS.length, 6);
  assert.ok(STORY_ORDERS.slice(0, GUIDED).every((o) => !o.sauce || !o.salt), '見本の間は一つの味');
  assert.ok(STORY_ORDERS.slice(GUIDED).some((o) => o.sauce && o.salt), '後半は混ざる');
});

test('タレ二本・塩一本を三本で作って、紙を巻き、先頭の客へ渡せる', () => {
  const s = newStall([{ sauce: 2, salt: 1 }]);
  take(s); take(s); take(s);
  select(s, 0); flavor(s, 'sauce'); select(s, 1); flavor(s, 'sauce'); select(s, 2); flavor(s, 'salt');
  assert.equal(whyNot(s), '');
  assert.equal(serve(s), false, '紙を巻く前は渡せない'); assert.equal(s.at, 0, '客列は飛ばさない');
  assert.equal(wrap(s), true); assert.equal(s.wrapped, true);
  assert.equal(serve(s), true); assert.equal(s.done, true); assert.equal(s.served, 1);
});

test('味をまちがえたら、選んで付けなおせる。取りすぎは「戻す」で訂正できる。理由を短く出す', () => {
  const s = newStall([{ sauce: 1, salt: 1 }]);
  take(s); take(s); take(s);
  assert.match(whyNot(s), /本数が多い/);
  assert.equal(wrap(s), false); assert.match(s.msg, /本数が多い/);
  putBack(s); assert.equal(s.hand.length, 2);
  select(s, 0); flavor(s, 'salt'); select(s, 1); flavor(s, 'salt');
  assert.match(whyNot(s), /タレが足りない/);
  select(s, 0); flavor(s, 'sauce'); assert.equal(whyNot(s), '');
  assert.equal(wrap(s), true);
  assert.equal(take(s), false, '紙を巻いた後は、もう取らない'); assert.match(s.msg, /渡すだけ/);
});

test('味がまだの串があると巻けない。選ばずに味を押すと、味のまだ無い最初の串へ付く', () => {
  const s = newStall([{ sauce: 0, salt: 2 }]);
  take(s); take(s); s.sel = -1;
  assert.match(whyNot(s), /味がまだ/);
  flavor(s, 'salt'); assert.deepEqual(s.hand.map((k) => k.flavor), ['salt', null]);
  flavor(s, 'salt'); assert.deepEqual(s.hand.map((k) => k.flavor), ['salt', 'salt']);
  assert.equal(wrap(s), true);
});

test('6注文を順に渡すと終わる。見本の3注文はエルゼが次の手を案内し、後半は案内しない', () => {
  const s = newStall();
  assert.equal(guide(s), '注文の本数を取って、タレか塩を付けてね。'); /* シナリオ室の初回案内（2026-12-02） */
  for (let n = 0; n < STORY_ORDERS.length; n++) {
    const o = front(s);
    for (let i = 0; i < o.sauce + o.salt; i++) take(s);
    s.hand.forEach((k, i) => { select(s, i); flavor(s, i < o.sauce ? 'sauce' : 'salt'); });
    if (n < GUIDED) assert.equal(guide(s), '持ち手に紙を巻いたら、私に渡して。お客さんには私が渡すから。'); else assert.equal(guide(s), '');
    assert.ok(wrap(s)); assert.ok(serve(s));
  }
  assert.equal(s.done, true); assert.equal(s.served, 6); assert.equal(s.mistakes, 0);
});

test('手元の串は美術室の6枚（味なし・タレ・塩 × 紙なし・紙あり）。CSS の仮の紙の帯・塩の点は消した', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  for (const f of ['plain', 'sauce', 'salt']) for (const p of ['paper', 'no_paper']) assert.ok(existsSync(new URL(`../assets/mini/kushiyaki/stall_skewer_${f}_${p}.webp`, import.meta.url)), f + p);
  const ui = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('stall_skewer_${k.flavor || \'plain\'}_${S.wrapped ? \'paper\' : \'no_paper\'}.webp'));
  assert.ok(!html.includes('.yt-sk .paper') && !html.includes('.yt-sk.salt::after'));
});
