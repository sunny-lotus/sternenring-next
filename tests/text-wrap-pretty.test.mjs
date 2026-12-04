// 技の書の右の欄・持ち物の札の説明：最後の行に一、二字だけ取り残さない（text-wrap:pretty。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('説明の折り返しを整える', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /body\.field-page \.bk-side,body\.field-page \.itcard \.small\{word-break:auto-phrase;text-wrap:pretty\}/);
});
