// 戦いの画面の「アイテム」も、メニューと同じ「持ち物」にそろえる（サニー 2026-11-30「アイテムは持ち物」。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('戦いの持ち物の言葉', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("'item', '持ち物', '使うと番を1回使う'"));
  assert.ok(ui.includes('<div class="grp">持ち物（使うと番を1回使う・残りの数）</div>'));
  assert.ok(ui.includes("'使った持ち物：'"));
  // コメントを除いた文字列の中に「アイテム」が残っていない
  const strs = ui.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').match(/'[^'\n]*'/g) || [];
  assert.deepEqual(strs.filter((s) => s.includes('アイテム')), []);
});
