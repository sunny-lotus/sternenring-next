// 地名の横の「仮配置」は作り手の印。ふだんは出さず、?badge=1 の時だけ出す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('仮配置の札は ?badge=1 の時だけ', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("$('map-badge').hidden = m.status !== 'provisional' || params.get('badge') !== '1';"));
});
