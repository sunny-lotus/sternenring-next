// 技の書・パッシブの札（2026-12-04 自動改善）：コストを上の「コスト 5/8」と同じ金の粒で。パッシブの頁の仲間の札にも顔
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('パッシブの札：コストは金の粒（8より大きい時だけ数）', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /コスト' \+ \(ap > 0 && ap <= 8 \? '<span class="pcpips nodep" role="img" aria-label="' \+ ap \+ '">'/);
  assert.match(ui, /data-lo="who" data-id="' \+ c \+ '"><img class="lo-face"[^\n]*\r?\n\s*'<small>' \+ L\.used\(set\[c\]\)/);
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /\.pcpips\.nodep\{margin:0 0 0 6px;gap:3px\}/);
});

test('パッシブの頁：札を選ぶ前は、付けている最初のパッシブの説明を出す（フィールドだけ）', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /SR\.pasOwner\(lo\.pick, id\) \? lo\.pick : \(FIELD \? mine0\.filter\(function \(s\) \{ return SR\.passives\[s\]; \}\)\[0\] \|\| null : null\)/);
});

test('パッシブの頁：まだ覚えていない札はうすく点線（メディアの中に入れない）', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /\nbody\.field-page \.bk-grid \.node\.lock\{opacity:\.5;filter:saturate\(\.35\);box-shadow:none;border-style:dashed\}/);
});
