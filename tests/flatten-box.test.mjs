import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three/three.module.js';
import { flattenBoxes } from '../src/render/flatten-box.js';
const tex = new THREE.Texture(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
const M = (rx, ry, o = {}) => { const t = tex.clone(); t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, ...o }); };
/** 三角形ごとに「場所・見える絵の位置・材料の色」を出す。順番によらず比べる */
const look = (m) => { const g = m.geometry, mats = [].concat(m.material), ix = g.index ? [...g.index.array] : null, gs = g.groups.length ? g.groups : [{ start: 0, count: ix.length, materialIndex: 0 }], out = [], v = new THREE.Vector2();
  for (const q of gs) for (let i = q.start; i < q.start + q.count; i++) { const k = ix[i], mt = mats[q.materialIndex]; v.fromBufferAttribute(g.attributes.uv, k); if (mt.map) { mt.map.updateMatrix(); v.applyMatrix3(mt.map.matrix); } out.push([...['X', 'Y', 'Z'].map((a) => g.attributes.position['get' + a](k).toFixed(3)), ...(mt.map ? v.toArray() : [0, 0]).map((x) => x.toFixed(4)), mt.color.getHex()].join()); }
  return out.sort(); };
test('箱の面のちがいが絵のくり返しだけなら1回で描く。見える絵の位置は同じ', () => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 3), [M(1, 2), M(-1, 2), M(3, 1), M(3, 1), M(0.5, 2), M(0.5, 2)]), was = look(b), r = new THREE.Group().add(b);
  assert.deepEqual(flattenBoxes(r), { meshes: 1, before: 6, after: 1 }); assert.ok(!Array.isArray(b.material)); assert.deepEqual(look(b), was);
});
test('色のちがう面は分けたまま。材料を分けあう箱は、まとめたあとも分けあい、ほかの箱とは分けあわない', () => {
  const side = M(1, 1), top = M(1, 2, { color: 0xff0000 }), A = [side, side, top, top, side, side], a = new THREE.Mesh(new THREE.BoxGeometry(), A), b = new THREE.Mesh(new THREE.BoxGeometry(), A), c = new THREE.Mesh(new THREE.BoxGeometry(), Array.from({ length: 6 }, () => M(1, 1))), was = look(a);
  flattenBoxes(new THREE.Group().add(a, b, c)); assert.equal(a.material.length, 2); assert.equal(a.material[0], b.material[0]); assert.notEqual(c.material, a.material[0]); assert.deepEqual(look(a), was);
});
test('手を入れた材料や、ほかの絵を持つ材料は、まとめない', () => {
  const m = () => { const q = M(1, 1); q.onBeforeCompile = () => {}; return q; }, b = new THREE.Mesh(new THREE.BoxGeometry(), [m(), m(), m(), m(), m(), m()]); flattenBoxes(new THREE.Group().add(b)); assert.equal(b.material.length, 6);
});
