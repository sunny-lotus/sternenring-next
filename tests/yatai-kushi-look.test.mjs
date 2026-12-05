import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// 2026-12-05 サニー「ゲーム性は屋台の手伝いを採用だけど、見た目は串焼き屋の屋台のほうがいい」（キュー 743）
test('屋台の手伝いの本は、串焼き屋の屋台と同じ茶色の枠と紙の頁', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#yatai .yt-book { position: relative; display: flex; width: min(980px, 100%); height: min(560px, 100%); background: #5a2f22; padding: 8px;'));
  assert.ok(html.includes('#yatai .yt-page.left { border-radius: 6px 2px 2px 6px; background: linear-gradient(90deg, #f3e7cc 86%, #dcc79e); }'));
  assert.ok(!html.includes('#yatai .yt-page.left { border-right: 2px dashed'));
});

test('左の頁は「注文帳」：お客さんは串焼きと同じ紙の札、空いた席は点線の「……」（743-2）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8');
  assert.ok(js.includes('<h2>注文帳 <small>'));
  assert.ok(js.includes('yt-cust empty'));
  assert.ok(html.includes('border: 1.5px solid rgba(120,90,50,.55); background: #fffaf0; }'));
  assert.ok(!html.includes('border: 2px solid #c9a050; border-radius: 12px'));
});

test('右の頁は串焼きと同じ焼き台の絵（左に豚・右に鳥）。串そのものを押して取る（743-3・2026-12-05 サニー「そのものをタッチ」）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8');
  assert.ok(html.includes('#yatai .yt-grill { display: grid; grid-template-columns: 1fr 1fr;'));
  assert.ok(html.includes('url(assets/mini/kushiyaki/grill_normal.webp)'));
  assert.ok(js.includes('<button type="button" class="yt-gr yt-bin ${m}${cueC(m)}" data-y="${m}"'));
  assert.ok(!js.includes('yt-meat'));
  assert.ok(!html.includes('.yt-bin .yt-sticks'));
});

test('手元は木の盆、タレ・塩はつぼと小皿そのものを押す、戻すは小さく（743-4）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8');
  assert.ok(html.includes('background: url(assets/mini/kushiyaki/serving_board.webp) center / 100% 100% no-repeat; } /* 手元は串焼きと同じ木の盆'));
  assert.ok(js.includes(`class="yt-obj sauce\${cueC('sauce')}"`));
  assert.ok(js.includes(`class="yt-obj salt\${cueC('salt')}"`));
  assert.ok(!html.includes('#yatai .yt-btn.flav'));
  assert.ok(html.includes('#yatai .yt-btn.back { flex: .45 1 0;'));
  assert.ok(!html.includes('#yatai .yt-btn.sauce { background: #f3d2b4; }'));
});
