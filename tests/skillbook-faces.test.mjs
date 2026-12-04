// 技の書の仲間の札に顔（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('技の書：仲間の札（data-lo="who"）に顔の絵を入れる', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /class="btn lo-who' \+ \(c === id \? ' sel' : ''\) \+ '" data-nav data-lo="who"[^\n]*<img class="lo-face" src="img\/' \+ SR\.img\[c\] \+ '_face\.jpg\?v=6" alt="">/);
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /\.lo-face\{width:32px;height:32px[^}]*border-radius:50%/);
  assert.match(html, /\.bk-top \.lo-face\{width:28px;height:28px\}/);
});
