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
  assert.ok(shelf.includes("'ミニゲーム帳・まだ記録なし'"));
  assert.ok(main.includes("thumb: 'assets/mini/kushiyaki/grill_bright.webp'")); assert.ok(main.includes("rank: best ? rankOf(best) : ''"));
  assert.ok(main.includes("tier: best >= 3500 ? 3 : best >= 1800 ? 2 : 1"));
  for (const r of ['#shelf .sh-rank {', '#shelf .sh-rank.r2 {', '#shelf .sh-rank.r3 {']) assert.ok(html.includes(r), r);
});

test('格の目安は結果の頁（rankOf）とそろっている', async () => {
  const { rankOf } = await import('../src/ui/kushiyaki.js');
  const tier = (best) => (best >= 3500 ? 3 : best >= 1800 ? 2 : 1);
  for (const b of [1, 1799, 1800, 3499, 3500, 9000]) assert.equal(['見習い', '一人前', '屋台の名人'][tier(b) - 1], rankOf(b));
});
