// カメラと主人公のあいだに立つ町の人は透かす（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('手前の町の人を透かす', async () => {
  const src = await readFile(new URL('../src/render/three-stage.js', import.meta.url), 'utf8');
  const m = /export function npcFadeWant\(px, pz, vx, vz, vl\) \{[\s\S]*?\n\}/.exec(src); assert.ok(m);
  const f = new Function(m[0].replace('export ', '') + '; return npcFadeWant;')();
  // カメラ (0,0)、主人公 (0,-8)
  const w = (x, z) => f(x, z, 0, -8, 8);
  assert.equal(w(0, -4), 0.25);    // あいだに立つ
  assert.equal(w(1, -3), 0.25);    // 少し横でもあいだ
  assert.equal(w(2, -4), 1);       // 横に離れている
  assert.equal(w(0, -9), 1);       // 主人公より奥
  assert.equal(w(0, -7.6), 1);     // 主人公のすぐ後ろ（0.6 以内）は透かさない
  assert.equal(w(0, 1), 1);        // カメラの後ろ
  assert.ok(src.includes("for (const mt of [am.mesh.material, am.face?.mesh.material]) if (mt) { mt.opacity = am.fadeK;"));
  assert.ok(src.includes("am.mesh.castShadow = am.fadeK > 0.8;"));
  assert.ok(src.includes('const at = am.fadeK < 0.95 ? 0.02 : mt.at0;'));
});
