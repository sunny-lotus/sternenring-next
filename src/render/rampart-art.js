// @ts-check
// 草原の奥の城壁の、年月のあと（2026-12-12 779-594）：同じ石の絵のくり返しに見えないよう、石の色のむら・雨だれ・足もとのコケと、つたを重ねる。
// つたは、美術室の「つたの石壁」（tex_wall_ivy）から葉だけを切り抜いた絵（wall_ivy_cut.webp）
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 切り抜いた4つの房の場所 [x, y, 幅, 高さ] @type {[number, number, number, number][]} */
export const IVY_RECTS = [[0, 0, 319, 262], [323, 0, 132, 169], [459, 0, 248, 210], [711, 0, 124, 78]];
/** 壁の絵の上に重ねる。石のある所だけにかかる（狭間のすきまは空のまま） @param {any} g @param {number} W @param {number} H @param {any} ivy つたの絵（無ければ石だけ） @param {number} seed @param {number[]} at つたのまん中の場所（0〜1。木のすき間） */
export function rampartAge(g, W, H, ivy, seed, at) {
  const r = rnd(seed), top = H * 0.185; g.save(); g.globalCompositeOperation = 'source-atop';
  const blob = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ c, /** @type {number} */ o) => { g.save(); g.translate(x, y); g.scale(a, b); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${c},${o})`); q.addColorStop(0.6, `rgba(${c},${o * 0.6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  const C = ['112,104,126', '176,150,118', '126,130,108', '120,108,112']; // 石の色のむら：青み・黄み・緑み・茶
  for (let x = -H * 0.2; x < W; x += H * (0.35 + r() * 0.4)) blob(x, H * (0.25 + r() * 0.7), H * (0.3 + r() * 0.45), H * (0.14 + r() * 0.24), C[Math.floor(r() * 4)], 0.28 + r() * 0.2);
  for (let x = H * 0.2; x < W; x += H * (0.3 + r() * 0.9)) { const w = H * (0.02 + r() * 0.035), h = H * (0.18 + r() * 0.34), q = g.createLinearGradient(0, top, 0, top + h); q.addColorStop(0, 'rgba(84,72,78,.42)'); q.addColorStop(1, 'rgba(92,80,84,0)'); g.fillStyle = q; g.filter = `blur(${(H / 110).toFixed(1)}px)`; for (let i = 0; i < 4; i++) g.fillRect(x + (r() - 0.5) * w * 2, top, w * (0.4 + r() * 0.5), h * (0.5 + r() * 0.5)); g.filter = 'none'; } // 雨だれ
  for (let x = 0; x < W; x += H * (0.12 + r() * 0.22)) blob(x, H * (0.97 + r() * 0.05), H * (0.14 + r() * 0.2), H * (0.06 + r() * 0.12), '108,118,78', 0.45 + r() * 0.25); // 足もとのコケ
  if (ivy) { let i = seed % 4;
    for (const c of at) { i++; // 上の段から垂れる房と、足もとからのぼる房を、かわるがわる
      const [sx, sy, sw, sh] = IVY_RECTS[[0, 2, 1, 2][i % 4]], k = H / 201 * [0.5, 0.56, 0.68, 0.56][i % 4] * (0.95 + r() * 0.15), x = c * W - sw * k / 2, up = i % 2 === 1, dy = up ? H - sh * k * 0.94 : top - sh * k * 0.06;
      const put = (/** @type {number} */ ox, /** @type {number} */ oy, /** @type {number} */ o, /** @type {string} */ f) => { g.globalAlpha = o; g.filter = f; g.drawImage(ivy, sx, sy, sw, sh, x + ox, dy + oy, sw * k, sh * k); g.globalAlpha = 1; g.filter = 'none'; };
      put(H * 0.012, H * 0.016, 0.4, 'brightness(0.35) blur(1px)'); put(0, 0, 1, 'none'); // 石に落ちる影と、葉
      const [tx, ty, tw, th] = IVY_RECTS[3], kk = k * 0.9, bx = x + sw * k * (r() < 0.5 ? -0.25 : 0.85), by = up ? H - th * kk : top + r() * H * 0.1; g.drawImage(ivy, tx, ty, tw, th, bx, by, tw * kk, th * kk); // 横にはみ出す小さな房
    } }
  g.restore();
}
