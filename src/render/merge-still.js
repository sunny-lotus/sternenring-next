// @ts-check
// 重さ（2026-12-11 779-562）：食卓のまわりの動かない木の部品（いすの座・脚・背、卓の脚）を、同じ材料ごとに1つの形へまとめる。1脚3回（影でまた3回）描いていたいすが、卓ごとに3回ですむ。見た目は変わらない
import { BufferAttribute, BufferGeometry, Mesh } from '../vendor/three/three.module.js';
const ATTRS = /** @type {[string, number][]} */ ([['position', 3], ['normal', 3], ['uv', 2]]);
/** @param {any} g まとめる組（中の組も見る）。材料が1つで、子のない板や箱だけをまとめる @returns {{before:number, after:number}} 描く数の前・後 */
export function mergeStill(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), sets = /** @type {Map<string, any[]>} */ (new Map()), n = { before: 0, after: 0 };
  g.traverse((/** @type {any} */ o) => {
    if (!o.isMesh || o === g) return; n.before++;
    const A = o.geometry.attributes; if (Array.isArray(o.material) || o.children.length || !o.visible || o.renderOrder || o.material.transparent || o.geometry.morphAttributes?.position || Object.keys(o.userData).length || Object.keys(A).length !== 3 || !ATTRS.every(([k]) => A[k]) || o.matrixWorld.determinant() <= 0) return;
    const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.layers.mask].join(); (sets.get(k) || sets.set(k, []).get(k))?.push(o);
  });
  n.after = n.before;
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const parts = list.map((o) => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return q.applyMatrix4(inv.clone().multiply(o.matrixWorld)); }), out = new BufferGeometry();
    for (const [k, size] of ATTRS) { const a = new Float32Array(parts.reduce((s, q) => s + q.attributes[k].count * size, 0)); let at = 0; for (const q of parts) { a.set(q.attributes[k].array, at); at += q.attributes[k].count * size; } out.setAttribute(k, new BufferAttribute(a, size)); }
    const m = new Mesh(out, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.layers.mask = list[0].layers.mask;
    for (const o of list) o.removeFromParent(); g.add(m); n.after -= list.length - 1;
  }
  return n;
}
