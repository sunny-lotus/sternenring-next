// 戦いの結果が出たら、左上の「フィールドへ戻る」は隠す（結果の画面の中にも同じボタンがあり、2つ並んでいた。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('フィールドへ戻るは1つ', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(main.includes("btn.classList.add('done', 'gone');"));
  assert.ok(html.includes('#battle-overlay:not(.status) #battle-back.gone { display: none; }'));
  assert.ok(ui.includes('data-act="field">フィールドへ戻る</button>'));   // 結果の中のボタンは残っている
});
