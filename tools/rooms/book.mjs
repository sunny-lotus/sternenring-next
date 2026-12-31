// 頁の上に置いてある、ダンジョンの本の置物（苔石の上に立つ、とじた本）と、洞窟の口。立て板の絵にする。つなぎの絵（美術室の絵が来たら入れかえる）
// 使い方：bash tools/bake-book.sh。?mori＝葉の本、?cave＝水晶の本、?mouth＝洞窟の口
import { kit, M } from './kit.mjs';
const key = new URL(import.meta.url).search.slice(1) || 'mori', K = kit(91 + key.length), { P, box, ell, rod, path, rr, tint, lamp, cyl } = K, mouth = key === 'mouth';
export { P, M }; export const LAMPS = K.LAMPS, MOSS = 1, CAM = mouth ? { eye: [0, 1.9, 9.5], look: [0, 1.75, 0], fov: 30, aspect: 1.35 } : { eye: [0, 1.5, 6], look: [0, .98, 0], fov: 24, aspect: 1 };
export const SUN = { open: true, from: [-.5, .8, .6], col: [0, 0, 0] }, AMB = (d) => { const t = Math.max(0, d[1]), f = Math.max(0, d[2]); return [.055 + .07 * t + .07 * f, .065 + .08 * t + .075 * f, .085 + .09 * t + .08 * f]; };
if (mouth) {
  const g = (a, r, z, s) => ell(Math.cos(a) * r[0], Math.sin(a) * r[1], z, s * rr(.8, 1.2), s * rr(.7, 1.1), .5, M.ROCK, tint([.36, .37, .36], .8, 1.15));
  box(0, -1, -.7, 2.6, 3.4, .1, M.CLOTH, [.012, .016, .022]); for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; g(a, [1.45, 2.0], 0, .42); g(a + .08, [2.0, 2.5], -.2, .55); g(a, [2.6, 2.9], -.5, .6); }
  for (let i = 0; i < 9; i++) ell(rr(-3.1, 3.1), .05, .45, rr(.15, .35), rr(.1, .22), .25, M.ROCK, tint([.36, .37, .36], .7, 1.1)); for (let i = 0; i < 90; i++) { const a = rr(.25, 2.9), q = rr(.92, 1.08); ell(Math.cos(a) * 2.5 * q, Math.sin(a) * 2.95 * q, .1, .16, .07, .13, M.LEAF, tint([.16, .28, .13], .6, 1.4)); }
  for (const x of [-1.05, 1.1]) for (let i = 0; i < 4; i++) rod([x + rr(-.15, .15), 0, .3], [x + rr(-.3, .3), rr(.3, .75), .35], .045, M.GLOW, [.16, .62, .62]); lamp(0, .7, .6, .8, [.4, .95, 1]);
} else {
  const C = key === 'cave' ? [.05, .12, .19] : [.045, .14, .075], GO = [.86, .62, .24], yaw = .42, k = Math.cos(yaw), s = Math.sin(yaw), Y = .52, W = 1.12, H = 1.5, D = .3;
  const at = (x, y, z) => [k * x + s * z, Y + y, -s * x + k * z], bx = (x, y, z, w, h, d, m, c) => { const q = at(x, y, z); box(q[0], q[1], q[2], w, h, d, m, c, yaw); }, line = (pts, r) => path(pts.map((p) => at(p[0], p[1], D / 2 + .035)), r, M.CLAY, GO);
  bx(0, 0, D / 2, W, H, .05, M.CLOTH, C); bx(0, 0, -D / 2, W, H, .05, M.CLOTH, C); bx(-W / 2 + .02, 0, 0, .06, H, D, M.CLOTH, C.map((v) => v * .8)); bx(.0, .05, 0, W - .08, H - .1, D - .04, M.STRAW, [.80, .72, .54]);
  const e = .1, x0 = -W / 2 + .16, x1 = W / 2 - e, y0 = e, y1 = H - e; line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], .014); for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const q = at(x, y, D / 2 + .03); ell(...q, .05, .05, .05, M.CLAY, GO); }
  const cx = (x0 + x1) / 2, cy = H / 2 + .02; if (key === 'cave') { for (const [x, h, w] of [[-.16, .34, .09], [.02, .56, .11], [.19, .40, .09]]) line([[cx + x - w, cy - .26], [cx + x - w, cy - .26 + h * .75], [cx + x, cy - .26 + h], [cx + x + w, cy - .26 + h * .75], [cx + x + w, cy - .26]], .014); }
  else { line([[cx, cy - .36], [cx, cy + .30]], .016); for (const q of [-1, 1]) { line([[cx, cy - .24], [cx + q * .23, cy - .10], [cx + q * .25, cy + .10], [cx, cy + .38]], .014); for (const v of [-.12, .02, .15]) line([[cx, cy + v - .04], [cx + q * .16, cy + v + .06]], .009); } }
  for (let i = 0; i < 9; i++) ell(rr(-.62, .62), .16, rr(-.3, .3), rr(.28, .46), rr(.26, .36), rr(.3, .42), M.ROCK, tint([.36, .37, .35], .8, 1.1)); ell(0, .3, 0, .85, .24, .55, M.ROCK, [.38, .39, .37]);
  for (let i = 0; i < 170; i++) { const a = rr(0, 6.28), r = rr(.86, 1.08); ell(Math.cos(a) * r, rr(-.02, .30) * (1.6 - r), Math.sin(a) * r * .62, rr(.07, .13), .05, rr(.07, .12), M.LEAF, tint([.15, .30, .15], .6, 1.4)); }
  lamp(1.2, 1.3, 1.9, .6, key === 'cave' ? [.45, .95, 1] : [.85, 1, .4]); lamp(-1.1, 1.8, 2.2, .7, [1, .82, .6]);
}
