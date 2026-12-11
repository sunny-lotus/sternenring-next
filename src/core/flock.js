// @ts-check
// 花畑の群れ（2026-12-11 779-558）：花の穂に1匹ずつとまった蝶（夜は蛍）が、人がそばを歩くと飛び立ち、輪をかいて舞って、人から離れた別の穂へおりる（8マスより遠い穂へは行かない。花がばらばらの地図で、地図のはしまで飛ばないように）
export const FLOCK_NEAR = 1.5, FLOCK_MIN = 12; // 飛び立つ近さ（マス）・畑とみなす花の数
/** @typedef {{x:number, y:number, up:number}} Bed @typedef {{bed:number, from:number, t0:number, dur:number, ph:number}} Fly */
/** @param {Bed[]} beds @param {number} n @param {() => number} rnd @returns {Fly[]} */
export function flockStart(beds, n, rnd) {
  const free = beds.map((_, i) => i), out = /** @type {Fly[]} */ ([]);
  while (out.length < n && free.length) { const bed = free.splice(Math.floor(rnd() * free.length), 1)[0]; out.push({ bed, from: bed, t0: -99, dur: 1, ph: rnd() * 6.28 }); }
  return out;
}
/** @param {Fly[]} list @param {Bed[]} beds @param {{x:number, y:number}[]} walkers 歩いている人の足もと（マスのまん中） @param {number} now 秒 @param {() => number} rnd @param {number} [near] 飛び立つ近さ */
export function flockStep(list, beds, walkers, now, rnd, near = FLOCK_NEAR) {
  const gap = (/** @type {Bed} */ b) => walkers.reduce((m, p) => Math.min(m, Math.hypot(p.x - b.x, p.y - b.y)), 99);
  for (const l of list) {
    if (now < l.t0 + l.dur || gap(beds[l.bed]) > near) continue;
    const used = new Set(list.map((q) => q.bed)), open = beds.map((b, i) => ({ i, d: gap(b) })).filter((q) => !used.has(q.i) && Math.hypot(beds[q.i].x - beds[l.bed].x, beds[q.i].y - beds[l.bed].y) < 8); if (!open.length) continue;
    const far = open.filter((q) => q.d > near + 0.7), pick = far.length ? far[Math.floor(rnd() * far.length)] : open.reduce((a, b) => b.d > a.d ? b : a);
    l.from = l.bed; l.bed = pick.i; l.t0 = now + rnd() * 0.3; l.dur = 3.4 + rnd() * 1.8;
  }
}
/** @param {Fly} l @param {Bed[]} beds @param {number} now @param {boolean} [calm] 動きを減らす設定：輪をかかず、まっすぐ移る */
export function flockAt(l, beds, now, calm = false) {
  const a = beds[l.from], b = beds[l.bed], k = Math.max(0, Math.min(1, (now - l.t0) / l.dur)), e = k * k * (3 - 2 * k), s = Math.sin(Math.PI * k), r = calm ? 0 : 0.7 * s, q = l.ph + k * 11;
  return { x: a.x + (b.x - a.x) * e + Math.cos(q) * r, y: a.y + (b.y - a.y) * e + Math.sin(q) * r * 0.5, h: a.up + (b.up - a.up) * e + (calm ? 0.5 : 1.5) * Math.pow(s, 0.7) + (calm ? 0 : 0.14 * s * Math.sin(k * 26 + l.ph)), fly: k > 0 && k < 1 };
}
