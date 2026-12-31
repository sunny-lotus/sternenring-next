// 1枚絵の部屋の、形を置く道具（影わたり「石工.mjs」のやり方を本編へ。2026-12-31 サニー「建物の中も影わたりと同じ方法で書いてほしい 一枚の絵に見えない床形式」）
// 場所は地図のマスと同じ数字（マス x,y の床は x..x+1, z=y..y+1）。高さは y。
export const M = { PLASTER: 0, WOOD: 1, PLANK: 2, CLOTH: 3, CLAY: 4, LEAF: 5, IRON: 6, GLOW: 7, STONE: 8, STRAW: 9, STRIPE: 10, QUILT: 11, ROCK: 12, WATER: 13, GRASS: 14, BRICK: 15, RUG: 16 };
export function kit(seed = 7) {
  const P = [], LAMPS = [];
  const R = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, rr = (a, b) => a + (b - a) * R(), tint = (c, a = .88, b = 1.12) => { const k = rr(a, b); return c.map((v) => v * k); };
  const box = (x, y, z, w, h, d, m, c, yaw = 0) => P.push({ t: 'b', c: [x, y + h / 2, z], h: [w / 2, h / 2, d / 2], m, col: c, s: Math.sin(yaw), k: Math.cos(yaw) });
  const cyl = (x, y, z, r, h, m, c) => P.push({ t: 'c', c: [x, y, z], r, h, m, col: c }), sph = (x, y, z, r, m, c) => P.push({ t: 's', c: [x, y, z], r, m, col: c }), ell = (x, y, z, a, b, c, m, col) => P.push({ t: 'e', c: [x, y, z], h: [a, b, c], m, col });
  const cone = (x, y, z, r, h, m, c) => P.push({ t: 'k', c: [x, y, z], r, h, m, col: c });
  const rod = (a, b, r, m, c) => P.push({ t: 'l', a, b, r, m, col: c }), path = (pts, r, m, c) => { for (let i = 1; i < pts.length; i++) rod(pts[i - 1], pts[i], r, m, c); };
  const lamp = (x, y, z, pow = 1, col = [1, .60, .25]) => { LAMPS.push([x, y, z, pow, col]); };
  return { P, LAMPS, R, rr, tint, box, cyl, sph, ell, cone, rod, path, lamp };
}
