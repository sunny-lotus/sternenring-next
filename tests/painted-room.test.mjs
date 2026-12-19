// 1枚絵の部屋（2026-12-19）：窓が絵の外に出ない・歩ける所がぜんぶ絵の中に写る・絵のファイルがある
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import * as THREE from '../src/vendor/three/three.module.js';
import { paintedWindow } from '../src/render/painted-room.js';

const root = new URL('../', import.meta.url);
test('窓は、どの画面の形でも絵の中に収まり、形がゆがまない', () => {
  for (const screen of [16 / 9, 812 / 375, 4 / 3, 375 / 812, 2.4]) for (const u of [-0.2, 0, 0.5, 1.1]) for (const v of [-0.2, 0.5, 1.2]) {
    const w = paintedWindow({ screen, paint: 16 / 9, zoom: 0.62, u, v, top: 0.056 });
    assert.ok(w.x >= 0 && w.x + w.w <= 1 + 1e-9 && w.y >= 0.056 - 1e-9 && w.y + w.h <= 1 + 1e-9, JSON.stringify({ screen, u, v, w }));
    assert.ok(Math.abs(w.w * (16 / 9) / w.h - screen) < 1e-6);
  }
});

test('1枚絵の部屋は、歩ける所がぜんぶ絵に写り、絵のファイルがそろっている', async () => {
  const world = JSON.parse(await readFile(new URL('data/world.json', root), 'utf8')); let n = 0;
  for (const id of world.maps) {
    const m = JSON.parse(await readFile(new URL(`data/maps/${id}.json`, root), 'utf8')), P = m.stage?.painted; if (!P) continue; n++;
    for (const f of [P.day, P.night]) if (f) assert.ok((await stat(new URL(f, root))).size > 1000, f);
    const cam = new THREE.PerspectiveCamera(P.view.fov, P.view.aspect, 0.1, 200); cam.position.fromArray(P.view.eye); cam.lookAt(new THREE.Vector3(...P.view.look)); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (m.collision[y][x] !== '#') for (const [dx, h] of [[-0.5, 0], [0.5, 0], [0, 2.4]]) { const q = new THREE.Vector3(x + 0.5 + dx, h, y + 0.5).project(cam); assert.ok(Math.abs(q.x) < 1 && Math.abs(q.y) < 1, `${id} ${x},${y} が絵の外`); }
  }
  assert.ok(n >= 1);
});
