// メニューの紙の上：銀貨・金貨の数を濃い色に（白で紙に溶けて「500」が「00」に見えた。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('メニューのお金：銀貨・金貨が紙の上で読める色', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('body.field-page #title .mbody .money.mnum .ag{color:#4e5a70;text-shadow:none}'));
  assert.ok(html.includes('body.field-page #title .mbody .money.mnum .au{color:#8a6208;text-shadow:none}'));
});
