// 技の書の右の欄・持ち物の札の説明：最後の行に一、二字だけ取り残さない（text-wrap:pretty。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('説明の折り返しを整える', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('body.field-page .bk-side,body.field-page .itcard .small,body.field-page #questBox,body.field-page #mapBox,body.field-page #statusBox{word-break:auto-phrase;text-wrap:pretty}'));
});

test('技の書の右の欄：下のはしはうすく消し、送り切れば最後の行が見える（2026-12-05）', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('body.field-page .bk-side .sbody{padding-bottom:18px;-webkit-mask-image:linear-gradient(180deg,#000 calc(100% - 18px),transparent);mask-image:linear-gradient(180deg,#000 calc(100% - 18px),transparent)}'));
});
