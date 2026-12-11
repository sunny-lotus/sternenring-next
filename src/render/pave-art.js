// @ts-check
// 石だたみの年月のあと（2026-12-12 779-598）：同じ石の絵のくり返しに見えないよう、うすい色のむら・すり減った明るい所・広場の目地の小さな草を重ねる。
// 広場に車輪のあとは足さない（2026-11-26 サニー「広場とかはいらないかなこの線」）
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** @param {any} g @param {number} T 1マスの大きさ @param {{x:number, y:number, w:number, h:number, plaza?:boolean}[]} paved 道と広場（マス） @param {number} seed */
export function paveAge(g, T, paved, seed) {
  paved.forEach((p, n) => {
    const r = rnd(seed + n * 131 + p.x * 7 + p.y * 13), k = p.plaza ? 1 : 0.38, A = p.w * p.h; // ふつうの道は、絵の中にむらがあるので、うすく
    g.save(); g.beginPath(); g.rect(p.x * T, p.y * T, p.w * T, p.h * T); g.clip();
    const blob = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t, /** @type {string} */ c, /** @type {number} */ o) => { g.save(); g.translate(x * T, y * T); g.rotate(t); g.scale(a * T, b * T); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${c},${o})`); q.addColorStop(0.55, `rgba(${c},${o * 0.6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    g.globalCompositeOperation = 'multiply';
    const C = ['202,200,206', '220,214,202', '204,207,196', '206,203,197']; // 青み・砂の黄み・コケの緑み・灰。濃い茶は、重なると赤黒いしみに見えたので使わない
    for (let y = 0; y < p.h; y += 2) for (let x = 0; x < p.w; x += 2.4) if (r() < 0.8) /* ます目ごとに1つ。でたらめに置くと、重なった所だけ濃いしみになった */ blob(p.x + x + r() * 2.4, p.y + y + r() * 2, 0.9 + r() * 1.3, 0.6 + r() * 0.8, r() * 3, C[Math.floor(r() * 4)], (0.4 + r() * 0.4) * k);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < A * 0.06; i++) blob(p.x + r() * p.w, p.y + r() * p.h, 0.6 + r() * 1.2, 0.3 + r() * 0.6, r() * 3, '236,224,204', 0.2 * k); // ふまれて明るくすり減った所
    if (p.plaza) for (let i = 0; i < A * 0.5; i++) { // 目地の草：ふちに近いほど多い
      const x = r() * p.w, y = r() * p.h, d = Math.min(x, y, p.w - x, p.h - y); if (r() > Math.exp(-d * 0.75) + 0.2) continue;
      const X = (p.x + x) * T, Y = (p.y + y) * T, L = T * (0.08 + r() * 0.08); blob(p.x + x, p.y + y, 0.28, 0.13, r() * 3, '112,110,84', 0.5); g.lineCap = 'round'; g.lineWidth = Math.max(0.8, T * 0.026);
      for (let j = 0, m = 8 + Math.floor(r() * 9); j < m; j++) { const a = -1.57 + (r() - 0.5) * 1.9, sx = X + (r() - 0.5) * T * 0.4, sy = Y + (r() - 0.5) * T * 0.08; g.strokeStyle = ['#84875e', '#97966c', '#727752'][j % 3]; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + Math.cos(a) * L * 0.5, sy + Math.sin(a) * L, sx + Math.cos(a) * L * 1.2, sy + Math.sin(a) * L * 1.3); g.stroke(); }
    }
    g.restore();
  });
}
