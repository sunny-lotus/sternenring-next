// プロローグ：行を上へ積む時、背の高い題でも下の行に重ならない（2026-12-05 サニー「プロローグ重なって見える」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('行の積み方：上の行の下の端を、下の行の上の端につける', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("(top = k === 0 ? -hh / 2 : top - hh)"));
  assert.ok(!main.includes('(-acc - hh / 2)'));
  // 計算を確かめる：新しい行 40px、題 120px → 題の下の端（top+120）が新しい行の上の端（-20）と同じ
  let top = 0; const ys = [40, 120].map((hh, k) => (top = k === 0 ? -hh / 2 : top - hh));
  assert.equal(ys[1] + 120, ys[0]);
});
