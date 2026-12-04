// 16:9 より細い窓では、左右の見える広さを 16:9 と同じに保つ（縦長で敵が左右の外に出ていた。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const fovFor = (a) => a >= 16 / 9 ? 34 : Math.min(75, 2 * Math.atan(Math.tan(17 * Math.PI / 180) * (16 / 9) / a) * 180 / Math.PI);
test('細い窓の縦の角度', async () => {
  const st = await readFile(new URL('../battle/js/stage3d.js', import.meta.url), 'utf8');
  assert.ok(st.includes('camera.fov = camera.aspect >= 16 / 9 ? 34 : Math.min(75, 2 * Math.atan(Math.tan(17 * Math.PI / 180) * (16 / 9) / camera.aspect) * 180 / Math.PI);'));
  assert.equal(fovFor(16 / 9), 34); assert.equal(fovFor(2.1), 34);
  const hw = (a) => Math.tan(fovFor(a) / 2 * Math.PI / 180) * a;   // 左右の広さ
  assert.ok(Math.abs(hw(4 / 3) - hw(16 / 9)) < 1e-9);
  assert.equal(fovFor(0.5), 75);
});
