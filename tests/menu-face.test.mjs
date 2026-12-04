// メニューの仲間の札：高さのある画面では顔の窓を大きく（2026-12-04 自動改善）。低い画面（スマホ横）の大きさは変えない
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('メニューの仲間の札：高さ521px以上で顔の窓を62pxに', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /@media \(min-height:521px\)\{body\.field-page #menuParty \.rpm\{grid-template-columns:92px[^}]*\}body\.field-page #menuParty \.rpf\{width:62px;height:62px/);
  assert.match(html, /\.rpf\{width:34px;height:34px;margin:4px\}/); // スマホ横はそのまま
});
