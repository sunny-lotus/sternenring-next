// メニューの右の欄に「いる所」（フィールドの左上の地名と同じ）を出す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('メニューに いる所', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes("if (FIELD) try { hereT = (parent.document.getElementById('map-title') || {}).textContent || ''; }"));
  assert.ok(ui.includes(`'<div class="here"><span>いる所</span><b>' + hereT.replace(`));
  assert.match(html, /\n\.rpg-info \.here\{gap:10px\}/);
});

test('スマホ横（背の低い画面）では いる所 を出さない', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /\n@media \(max-height:480px\)\{\.rpg-info \.here\{display:none\}\}/);
});
