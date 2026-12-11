// @ts-check
// 木のブランコ（2026-12-11 779-566）：少しななめから見た、ひも2本と木の板。つなぎの絵（依頼_木のブランコの絵_美術室.md）
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** @param {any} g @param {number} W @param {number} H 上のはしが枝にむすぶ所。板は下のはし */
export function swingArt(g, W, H) {
  const r = rnd(31), L = W * 0.2, R = W * 0.8, b = H - W * 0.17; g.lineCap = g.lineJoin = 'round';
  for (const x of [L, R]) { // よりあわせたひも
    g.strokeStyle = '#5e4c3c'; g.lineWidth = W * 0.042; g.beginPath(); g.moveTo(x, W * 0.02); g.lineTo(x, b); g.stroke(); g.strokeStyle = '#b39c78'; g.lineWidth = W * 0.029; g.stroke();
    g.strokeStyle = 'rgba(96,74,54,.75)'; g.lineWidth = W * 0.009; for (let y = W * 0.03; y < b; y += W * 0.036) { g.beginPath(); g.moveTo(x - W * 0.014, y + W * 0.016); g.lineTo(x + W * 0.014, y); g.stroke(); }
    for (const [y, k] of [[W * 0.035, 0.05], [b - W * 0.055, 0.04]]) { g.fillStyle = '#a58d68'; g.strokeStyle = '#5e4c3c'; g.lineWidth = W * 0.011; g.beginPath(); g.ellipse(x, y, W * k, W * k * 0.75, 0, 0, 7); g.fill(); g.stroke(); } } // むすび目
  const t = b - W * 0.035, h = W * 0.075, f = W * 0.06, top = () => { g.beginPath(); g.moveTo(W * 0.1, t); g.lineTo(W * 0.9, t); g.lineTo(W * 0.955, t + h); g.lineTo(W * 0.045, t + h); g.closePath(); };
  top(); g.fillStyle = '#b0926c'; g.fill(); g.save(); g.clip(); for (let i = 0; i < 60; i++) { const x = r() * W, y = t + r() * h; g.strokeStyle = r() < 0.5 ? 'rgba(98,72,50,.4)' : 'rgba(224,202,164,.45)'; g.lineWidth = W * 0.005 + r() * W * 0.006; g.beginPath(); g.moveTo(x, y); g.lineTo(x + W * (0.05 + r() * 0.14), y + (r() - 0.5) * 2); g.stroke(); } g.restore();
  g.strokeStyle = '#584232'; g.lineWidth = W * 0.012; top(); g.stroke(); g.fillStyle = '#86694c'; g.fillRect(W * 0.045, t + h, W * 0.91, f); g.strokeRect(W * 0.045, t + h, W * 0.91, f); // 板の上と、手前の厚み
  for (const x of [L, R]) { g.strokeStyle = '#5e4c3c'; g.lineWidth = W * 0.036; g.beginPath(); g.moveTo(x, t - W * 0.02); g.lineTo(x, t + h * 0.45); g.stroke(); g.strokeStyle = '#b39c78'; g.lineWidth = W * 0.024; g.stroke(); }
}
