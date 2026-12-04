// メニューから開いた「会話の記録」「本棚」は、閉じるとメニューへ戻る（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('閉じるとメニューへ戻る', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const bl = await readFile(new URL('../src/ui/backlog.js', import.meta.url), 'utf8');
  const sh = await readFile(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
  assert.ok(main.includes("closeStatus(); backToMenu.log = true; setTimeout(() => backlog.open(), 400);"));
  assert.ok(main.includes("closeStatus(); backToMenu.shelf = true; setTimeout(() => shelf.open(), 400);"));
  assert.ok(main.includes("if (backToMenu.log) { backToMenu.log = false; menuFocus = 'logBtn'; setTimeout(() => openStatus(), 60); }"));
  assert.ok(main.includes("menuFocus = 'storyBtn'"));
  assert.ok(main.includes("postMessage({ type: 'sr-menu-show', ...(menuFocus ? { focus: menuFocus } : {}) }"));
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('nav.refresh(); if (ev.data.focus) menuFocusOn(ev.data.focus);'));
  assert.ok(main.includes("${menuFocus && !win ? '&focus=' + menuFocus : ''}")); // 読んでおいたメニューが無い時
  assert.ok(ui.includes("var q = new URLSearchParams(location.search).get('focus'); if (!q) return;")); // ふつうに開いた時は持ち物から（focus が無い）
  assert.ok(bl.includes("e.key === 'Escape') { e.preventDefault(); back(); return; }"));
  assert.ok(sh.includes("if (t.getAttribute('data-sh') === 'close') back();"));
  assert.ok(sh.includes("else if (t.hasAttribute('data-book')) { close(); openBook(")); // 本へ進む時は戻さない
});
