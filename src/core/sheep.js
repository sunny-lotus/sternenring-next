// @ts-check
// 放牧地のひつじ（2026-12-11 779-569）：少し歩く → 草を食べる → 顔を上げる → また食べる。1匹ずつ自分の持ち場があり、時計だけで決まるので覚えておく物がない。夜はすわって眠る
/** @typedef {{x0:number, x1:number, y0:number, y1:number}} Pen 歩ける広さ */
export const SHEEP_LOOP = 15, SHEEP_LOOK = 4.2; const WALK = 2.6;
const rnd = (/** @type {number} */ a) => { const v = Math.sin(a * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const spot = (/** @type {number} */ i, /** @type {number} */ n, /** @type {number} */ count, /** @type {Pen} */ p) => { const w = (p.x1 - p.x0) / count; return { x: p.x0 + w * (i + 0.12 + 0.76 * rnd(i * 13 + n * 3.1)), y: p.y0 + (p.y1 - p.y0) * (((i * 2) % 3) / 3 + 0.3 * rnd(i * 5 + n * 7.7)) }; };
/** @param {number} i 何匹め @param {number} count @param {number} now 秒 @param {Pen} pen @param {{x:number,y:number}[]} [people] @param {boolean} [night] @param {boolean} [calm] 動きを減らす：歩かない
 * @returns {{x:number, y:number, dir:number, pose:'stand'|'graze'|'walk1'|'walk2'|'sleep'}} */
export function sheepAt(i, count, now, pen, people = [], night = false, calm = false) {
  if (night || calm) { const p = spot(i, 0, count, pen); return { ...p, dir: rnd(i * 3.3) < 0.5 ? -1 : 1, pose: night ? 'sleep' : 'graze' }; }
  const T = now + i * 4.1, n = Math.floor(T / SHEEP_LOOP), u = T - n * SHEEP_LOOP, a = spot(i, n, count, pen), b = spot(i, n + 1, count, pen), dir = b.x >= a.x ? 1 : -1;
  if (u < WALK) { const k = u / WALK, e = k * k * (3 - 2 * k); return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, dir, pose: Math.floor(u * 4) % 2 ? 'walk1' : 'walk2' }; }
  let near = SHEEP_LOOK, at = 0; for (const p of people) { const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < near) { near = d; at = p.x >= b.x ? 1 : -1; } }
  if (at) return { ...b, dir: at, pose: 'stand' }; // 人が近いと、顔を上げてそちらを見る
  return { ...b, dir, pose: u > 8 && u < 10 + i % 2 ? 'stand' : 'graze' };
}
