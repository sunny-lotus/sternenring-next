import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three/three.module.js';
import { mergeStill } from '../src/render/merge-still.js';
/** 描かれる三角形の点を、組から見た場所・向き・絵の位置・材料で出す（順番によらず比べる） */
const look = (g) => { const out = [], inv = (g.updateMatrixWorld(true), g.matrixWorld.clone().invert()); g.traverse((o) => { if (!o.isMesh) return; const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)), A = q.attributes;
  for (let i = 0; i < A.position.count; i++) out.push([...['X', 'Y', 'Z'].flatMap((a) => [A.position['get' + a](i), A.normal['get' + a](i)]), A.uv.getX(i), A.uv.getY(i)].map((x) => (x + 1e-9).toFixed(3).replace('-0.000', '0.000')).join() + [].concat(o.material)[0].name); }); return out.sort(); };
const M = (name, o = {}) => new THREE.MeshStandardMaterial({ name, ...o }), put = (geo, m, x, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.x = x; o.rotation.y = ry; o.castShadow = true; return o; };
test('同じ材料の部品は1つになり、場所・向き・絵は変わらない（組が動いていても、中の組が回っていても）', () => {
  const g = new THREE.Group(), ch = new THREE.Group(), a = M('a'), b = M('b'); g.position.set(5, 1, 2); ch.rotation.y = 1; ch.position.z = 3; g.add(ch);
  ch.add(put(new THREE.BoxGeometry(1, 2, 3), a, 1, 0.4), put(new THREE.CylinderGeometry(1, 1, 2, 5), b, 2)); g.add(put(new THREE.BoxGeometry(), a, -2), put(new THREE.PlaneGeometry(), b, 4)); const was = look(g);
  assert.deepEqual(mergeStill(g), { before: 4, after: 2 }); assert.deepEqual(look(g), was);
});
test('すける物・材料が面ごとにちがう物・影のあるなしがちがう物は、まとめない', () => {
  const g = new THREE.Group(), a = M('a'), t = M('t', { transparent: true }), s = put(new THREE.BoxGeometry(), a, 0); s.castShadow = false;
  g.add(put(new THREE.BoxGeometry(), t, 0), put(new THREE.BoxGeometry(), t, 1), put(new THREE.BoxGeometry(), [a, a, a, a, a, a], 2), put(new THREE.BoxGeometry(), a, 3), s); assert.deepEqual(mergeStill(g), { before: 5, after: 5 });
});
