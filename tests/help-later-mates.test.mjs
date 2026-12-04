// 遊び方：まだ仲間でない人の武器は、町から開いた時は出さない（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('遊び方の先の仲間', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<span class="later">、フレア＝フランベルジュ・斬撃、セレナ＝レイピア・貫通、リヒト＝ツヴァイハンダー・強撃</span>'));
  assert.ok(html.includes('body.field-page #pg-help .later{display:none}'));
});
