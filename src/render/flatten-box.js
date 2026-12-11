// @ts-check
// 重さ（2026-12-11 779-552）：面ごとに材料を持つ箱は、1個で面の数（6回。影でまた6回）だけ描く。面のちがいが「絵のくり返しの回数」だけなら、
// それを UV に焼きこんで、同じ材料の面を1回にまとめる。見た目は変わらない
import { Vector2 } from '../vendor/three/three.module.js';
const OTHER = ['emissiveMap', 'bumpMap', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'envMap', 'displacementMap'];
const KEYS = ['type', 'roughness', 'metalness', 'emissiveIntensity', 'transparent', 'opacity', 'alphaTest', 'side', 'depthWrite', 'depthTest', 'blending', 'fog', 'vertexColors', 'visible', 'flatShading', 'toneMapped'];
/** 同じに見える材料なら同じ文字になる。くらべられない材料（ほかの絵・手を入れた計算・覚え書きつき）は、その材料だけの文字 @param {any} m */
function sameKey(m) {
  if (!m || OTHER.some((k) => m[k]) || Object.hasOwn(m, 'onBeforeCompile') || Object.hasOwn(m, 'customProgramCacheKey') || Object.keys(m.userData || {}).length) return 'only:' + m?.uuid;
  const t = m.map; return [...KEYS.map((k) => m[k]), m.color?.getHex(), m.emissive?.getHex(), t ? [t.source.uuid, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.anisotropy, t.colorSpace, t.flipY, t.channel].join() : '-'].join('|');
}
/** 下にある、材料を2つ以上持つ板や箱をまとめる。もとの材料を分けあっていた物どうしは、まとめたあとも分けあう（濃さをいっしょに変えるため）
 * @param {any} root @returns {{meshes:number, before:number, after:number}} 直した数と、描く回数の前・後 */
export function flattenBoxes(root) {
  const made = new Map(), v = new Vector2(), n = { meshes: 0, before: 0, after: 0 };
  root.traverse((/** @type {any} */ o) => {
    if (!o.isMesh || !Array.isArray(o.material) || !o.geometry.groups.length || o.geometry.morphAttributes?.position) return;
    const G = o.geometry, gs = G.groups.filter((/** @type {any} */ q) => o.material[q.materialIndex]), keys = gs.map((/** @type {any} */ q) => sameKey(o.material[q.materialIndex])), uniq = [...new Set(keys)];
    if (uniq.length >= gs.length || !G.attributes.uv) return;
    const g = G.clone(), uv = g.attributes.uv, idx = G.index ? [...G.index.array] : Array.from({ length: G.attributes.position.count }, (_, i) => i), owner = new Int32Array(uv.count).fill(-1);
    for (const [k, q] of gs.entries()) for (let i = q.start; i < Math.min(idx.length, q.start + q.count); i++) { if (owner[idx[i]] >= 0 && owner[idx[i]] !== k) return; owner[idx[i]] = k; } // 点を2つの面が分けあう形は、さわらない
    for (let i = 0; i < uv.count; i++) { const m = owner[i] >= 0 ? o.material[gs[owner[i]].materialIndex] : null; if (!m?.map || keys[owner[i]].startsWith('only:')) continue; if (m.map.matrixAutoUpdate) m.map.updateMatrix(); v.fromBufferAttribute(uv, i).applyMatrix3(m.map.matrix); uv.setXY(i, v.x, v.y); }
    const out = /** @type {number[]} */ ([]), mats = /** @type {any[]} */ ([]); g.clearGroups();
    for (const [j, k] of uniq.entries()) {
      const st = out.length; for (const [i, q] of gs.entries()) if (keys[i] === k) for (let a = q.start; a < Math.min(idx.length, q.start + q.count); a++) out.push(idx[a]);
      g.addGroup(st, out.length - st, j); const m0 = o.material[gs[keys.indexOf(k)].materialIndex]; let m = made.get(m0);
      if (!m) { if (k.startsWith('only:') || !m0.map) m = m0; else { m = m0.clone(); m.map = m0.map.clone(); m.map.repeat.set(1, 1); m.map.offset.set(0, 0); m.map.rotation = 0; m.map.matrixAutoUpdate = true; } made.set(m0, m); }
      mats.push(m);
    }
    g.setIndex(out); n.meshes++; n.before += gs.length; n.after += mats.length;
    if (mats.length === 1) { g.clearGroups(); o.material = mats[0]; } else o.material = mats; o.geometry = g; // もとの形は使い回しの棚（roundCache）にあるので、片づけない
  });
  return n;
}
