// 子獣の群れ（2026-12-05 サニー「子獣の群れが強すぎる」）：5体→4体、1体の攻撃 0.83→0.65
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('子獣の群れは4体・子獣の攻撃は0.65', () => {
  const s = readFileSync(new URL('../battle/js/data.js', import.meta.url), 'utf8');
  assert.ok(s.includes("party: ['pup', 'pup', 'pup', 'pup'] },"));
  assert.match(s, /name: '子獣', hp: 70, k: 25, regen: 8, speed: 62, brave: false, atk: 0\.65/);
  assert.ok(readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8').includes('js/data.js?v=ch1m6'));
});
