// @ts-check
// 草原の奥の城壁の、年月のあと（2026-12-12 779-594）：同じ石の絵のくり返しに見えないよう、石の色のむら・雨だれ・足もとのコケと、つたを重ねる。
// つたは、美術室の「つたの石壁」（tex_wall_ivy）から葉だけを切り抜いた絵（wall_ivy_cut.webp）
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 切り抜いた4つの房の場所 [x, y, 幅, 高さ] @type {[number, number, number, number][]} */
export const IVY_RECTS = [[0, 0, 319, 262], [323, 0, 132, 169], [459, 0, 248, 210], [711, 0, 124, 78]];
/**
 * つたの房の置き場所。壁の高さを 1 とした座標（左上が原点。横は 0〜aspect）で返す。はしからはみ出す分は切る
 * @param {number} seed @param {number[]} at 房のまん中（0〜1） @param {number} aspect 壁の横÷高さ
 * @param {number} [size] 房の大きさの倍率（高い城壁では、壁の高さに合わせると大きすぎるので小さく）
 * @returns {{x:number, y:number, w:number, h:number, u0:number, v0:number, u1:number, v1:number}[]} u・v は、切り抜きの絵の中の場所（ドット）
 */
export function ivyPlaces(seed, at, aspect, size = 1) {
  const r = rnd(seed + 977), top = 0.185, out = []; let i = seed % 4;
  const add = (/** @type {number} */ n, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ k) => { const [sx, sy, sw, sh] = IVY_RECTS[n], x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(aspect, x + sw * k), y1 = Math.min(1, y + sh * k); if (x1 - x0 > 0.02 && y1 - y0 > 0.02) out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, u0: sx + (x0 - x) / k, v0: sy + (y0 - y) / k, u1: sx + (x1 - x) / k, v1: sy + (y1 - y) / k }); };
  for (const c of at) { i++; // 上の段から垂れる房と、足もとからのぼる房を、かわるがわる。横に小さな房を1つそえる
    const n = [0, 2, 1, 2][i % 4], [, , sw, sh] = IVY_RECTS[n], k = [0.5, 0.56, 0.68, 0.56][i % 4] * (0.95 + r() * 0.15) * size / 201, x = c * aspect - sw * k / 2, up = i % 2 === 1;
    add(n, x, up ? 1 - sh * k * 0.94 : top - sh * k * 0.06, k); const t = IVY_RECTS[3], kk = k * 0.9; add(3, x + sw * k * (r() < 0.5 ? -0.25 : 0.85), up ? 1 - t[3] * kk : top + r() * 0.1, kk);
  }
  return out;
}
/** 塔の絵（214×640）の、描かれた細いつたの所に重ねる房 [房の番号, 左, 上, 大きさ（塔の絵のドット÷房の絵のドット）] @type {[number, number, number, number][]} */
const TOWER_IVY = [[1, 112, 226, 0.62], [3, 20, 438, 0.6], [1, 146, 530, 0.36]];
/** 塔のつた（779-597）。ivyPlaces と同じ形。塔の絵の高さを 1 とした座標。塔の横のふちで切れる（うしろへ回りこむように見える） @returns {ReturnType<typeof ivyPlaces>} */
export function towerIvyPlaces() {
  return TOWER_IVY.map(([n, x, y, k]) => { const [sx, sy, sw, sh] = IVY_RECTS[n], x0 = Math.max(27, x), x1 = Math.min(185, x + sw * k); return { x: x0 / 640, y: y / 640, w: (x1 - x0) / 640, h: sh * k / 640, u0: sx + (x0 - x) / k, v0: sy, u1: sx + (x1 - x) / k, v1: sy + sh }; });
}
/** 壁の絵の上に重ねる（石のむら・雨だれ・コケと、つたの影。つたの葉は、風でゆれるよう別の板にする）。石のある所だけにかかる @param {any} g @param {number} W @param {number} H @param {any} ivy つたの絵（無ければ石だけ） @param {number} seed @param {number[]} at つたのまん中の場所（0〜1。木のすき間） @param {number} [size] 房の大きさの倍率 */
export function rampartAge(g, W, H, ivy, seed, at, size = 1) {
  const r = rnd(seed), top = H * 0.185; g.save(); g.globalCompositeOperation = 'source-atop';
  const blob = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ c, /** @type {number} */ o) => { g.save(); g.translate(x, y); g.scale(a, b); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${c},${o})`); q.addColorStop(0.6, `rgba(${c},${o * 0.6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  const C = ['112,104,126', '176,150,118', '126,130,108', '120,108,112']; // 石の色のむら：青み・黄み・緑み・茶
  for (let x = -H * 0.2; x < W; x += H * (0.35 + r() * 0.4)) blob(x, H * (0.25 + r() * 0.7), H * (0.3 + r() * 0.45), H * (0.14 + r() * 0.24), C[Math.floor(r() * 4)], 0.28 + r() * 0.2);
  for (let x = H * 0.2; x < W; x += H * (0.3 + r() * 0.9)) { const w = H * (0.02 + r() * 0.035), h = H * (0.18 + r() * 0.34), q = g.createLinearGradient(0, top, 0, top + h); q.addColorStop(0, 'rgba(84,72,78,.42)'); q.addColorStop(1, 'rgba(92,80,84,0)'); g.fillStyle = q; g.filter = `blur(${(H / 110).toFixed(1)}px)`; for (let i = 0; i < 4; i++) g.fillRect(x + (r() - 0.5) * w * 2, top, w * (0.4 + r() * 0.5), h * (0.5 + r() * 0.5)); g.filter = 'none'; } // 雨だれ
  for (let x = 0; x < W; x += H * (0.12 + r() * 0.22)) blob(x, H * (0.97 + r() * 0.05), H * (0.14 + r() * 0.2), H * (0.06 + r() * 0.12), '108,118,78', 0.45 + r() * 0.25); // 足もとのコケ
  if (ivy) { g.globalAlpha = 0.45; g.filter = 'brightness(0.35) blur(1px)'; for (const p of ivyPlaces(seed, at, W / H, size)) g.drawImage(ivy, p.u0, p.v0, p.u1 - p.u0, p.v1 - p.v0, (p.x + 0.012) * H, (p.y + 0.016) * H, p.w * H, p.h * H); g.globalAlpha = 1; g.filter = 'none'; } // 石に落ちる影
  g.restore();
}
