// メニューの仲間の札：HP・ブレイクゲージ・MP を言葉の中で折らない（2026-12-04 自動改善：667×375 で「ブレイクゲー／ジ」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('能力の数を言葉の中で折らない', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('.rps{display:flex;flex-wrap:wrap;column-gap:14px;row-gap:0;font-size:12px;color:#c9cfee}.rps>span{white-space:nowrap}'));
  assert.ok(html.includes('  .rps{column-gap:10px;font-size:12px}.rps .k{order:1}'));
  assert.doesNotMatch(html, /\.rps\{gap:/); // 古い決まりは残さない
});
