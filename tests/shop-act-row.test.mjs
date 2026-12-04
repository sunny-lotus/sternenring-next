// 店の札：買う・作るの列は絵の下までのばし、ボタンが2段に折れないように（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('店の札のボタンの列', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /body\.field-page \.itcard\.hasimg\.insell \.itact\{margin-left:-56px\}/);
});
