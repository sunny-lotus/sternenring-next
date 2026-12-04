// 手記：メインの札に「メイン」と出さない（見出し「メインクエスト」とかさなる）。すんだ時だけ判子（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('メインの札は見出しとかさねない', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes("(q.kind === 'main' && q.state !== 'done' ? '' : '<i>' + tag[q.state] + '</i>')"));
  assert.ok(!ui.includes("q.kind === 'main' ? 'メイン' : tag[q.state]"));
  assert.ok(!html.includes('#questBox .qe.main h4 i{'));
});
