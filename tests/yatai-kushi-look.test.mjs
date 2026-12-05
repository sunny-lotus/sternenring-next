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
