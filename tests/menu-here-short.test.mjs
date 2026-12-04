// 低い画面（スマホ横）のメニュー：上の帯に、いまいる所を短く（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('メニューの上の帯に、いる所', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<h2>メニュー</h2><small class="mhere" id="mHere" hidden></small>'));
  assert.ok(ui.includes("mHere.textContent = hereT.indexOf('・') > 0 ? hereT.slice(hereT.indexOf('・') + 1) : hereT; mHere.hidden = !hereT;"));
  assert.ok(html.includes('#pg-menu .mhead .mhere{display:none}@media (max-height:480px){#pg-menu .mhead .mhere:not([hidden]){display:block;'));
  assert.ok(html.includes('max-width:30vw;margin:0 62px 0 auto;')); // 右上のライオンのボタンと重ならない
  assert.match(html, /js\/ui\.js\?v=p\d+/);
});
