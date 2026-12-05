// 通常戦の三体の名前：「敵A」→「魔獣A」（通常戦A・B・Cは魔獣。サニー 2026-11-22。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('通常戦の名前は魔獣', async () => {
  const eng = await readFile(new URL('../battle/js/engine.js', import.meta.url), 'utf8');
  assert.ok(eng.includes("name: '魔獣' + (enc.count === 1 ? '' : 'ABC'[i])")); // 1体だけの時は A を付けない（2026-12-05）
  assert.ok(!eng.includes("name: '敵' + 'ABC'[i]"));
});
