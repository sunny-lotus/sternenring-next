import { existsSync } from 'node:fs';
// 本棚のミニゲーム帳（2026-12-01）：屋台の絵を小さく出し、いちばんの記録には結果の頁と同じ格のはんこ。まだ遊んでいなければ「まだ記録なし」
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const shelf = readFileSync(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('本棚のミニゲーム帳：絵・格のはんこ・まだ記録なし', () => {
  assert.ok(shelf.includes('<img class="sh-thumb" src="${esc(m.thumb)}" alt="">'));
  assert.ok(shelf.includes('<em class="sh-rank r${m.tier || 1}">'));
  assert.ok(shelf.includes("'まだ記録なし'"));
  assert.ok(main.includes("thumb: 'assets/mini/kushiyaki/grill_bright.webp'"));
  assert.ok(main.includes("rank: b2 ? niwakeRank(b2) : ''"), '格のはんこは荷分けに残る');
  for (const r of ['#shelf .sh-rank {', '#shelf .sh-rank.r2 {', '#shelf .sh-rank.r3 {']) assert.ok(html.includes(r), r);
});

test('格の目安は結果の頁（rankOf）とそろっている', async () => {
  const { rankOf } = await import('../src/ui/kushiyaki.js');
  const tier = (best) => (best >= 5200 ? 3 : best >= 2700 ? 2 : 1);
  for (const b of [1, 2699, 2700, 5199, 5200, 9000]) assert.equal(['見習い', '一人前', '屋台の名人'][tier(b) - 1], rankOf(b));
});

test('本棚のミニゲームの行：格の札のとなりに、3つのひし形で段を見せる（上の段があるのが絵で分かる）', () => {
  const shelf = readFileSync(new URL('../src/ui/shelf.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(shelf.includes('<i class="sh-pips" aria-hidden="true">') && html.includes('#shelf .sh-pips i.on {'));
});

test('本棚の短編の行にも小さい絵（その話の絵の1枚目）', () => {
  const shelf = readFileSync(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
  assert.ok(shelf.includes("const img = c.thumb || Object.values(c.images || {})[0] || '';"));
  const c = JSON.parse(readFileSync(new URL('../data/mysteries.json', import.meta.url), 'utf8')).cases.find((x) => x.id === 'lantern');
  assert.ok(existsSync(new URL('../' + Object.values(c.images)[0], import.meta.url)));
});

test('本棚の進み具合は色つきの札（まだ・途中・終わり）', () => {
  const shelf = readFileSync(new URL('../src/ui/shelf.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(shelf.includes("stChip(st, s.closed ? 'done' : s.solved || s.open ? 'mid' : 'new')") && shelf.includes("stChip(st, s.solved ? 'done' : s.heard.length ? 'mid' : 'new')"));
  for (const k of ['#shelf .sh-st {', '#shelf .sh-st.mid {', '#shelf .sh-st.done {']) assert.ok(html.includes(k), k);
});

test('本棚は見出しで分ける（ミニゲーム帳／謎解きの本／覚えた心得）。行ごとに「ミニゲーム帳・」をくり返さない', () => {
  const shelf = readFileSync(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
  assert.ok(shelf.includes("${mini ? '<h3>ミニゲーム帳</h3>' + mini : ''}<h3>謎解きの本") && !shelf.includes('ミニゲーム帳・'));
});

// 743-5（2026-12-05 サニー「ゲーム性は屋台の手伝いを採用だけど、見た目は串焼き屋の屋台のほうがいい」）
test('ミニゲーム帳の串焼きは一つ：名前は串焼き屋の屋台、開くと屋台の手伝い。いちばんの点と格のはんこ', () => {
  assert.ok(main.includes("return { id: 'kushiyaki', title: '串焼き屋の屋台', best: yb, ready: !!record.flags['story.norn.meal'], open: () => { miniFromShelf = true; yatai.open(); }"));
  assert.ok(main.includes("rank: yb ? stallRank(yb) : '', tier: stallTier(yb)"));
  assert.ok(!main.includes("{ id: 'yatai', title: '屋台の手伝い'"), '屋台の手伝いの札は消した');
  assert.ok(!main.includes('kushi.open(); }, thumb'), '古い焼き台ゲームは本棚から開かない');
});
