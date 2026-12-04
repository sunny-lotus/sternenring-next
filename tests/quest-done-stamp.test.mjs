// 手記の「すんだ」印は朱の判子（2026-12-04 自動改善）：灰色の札の古い規則は残さない
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('手記：すんだ印は朱の枠・少し傾け、灰色の札は消した', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /#questBox \.qe\.done h4 i\{[^}]*color:#b03a22;border:1\.5px solid #b03a22[^}]*transform:rotate\(-7deg\)/);
  assert.doesNotMatch(html, /#questBox \.qe\.done h4 i\{background:#c9c4a8\}/);
});
