// @ts-check
// 干し草の山（2026-12-11 779-567）：まん中の棒のまわりに積んだ干し草。大きい山には三つまたのフォークを立てかける。つなぎの絵（依頼_干し草の山の絵_美術室.md）。横 200 のますで描く
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const wide = (/** @type {number} */ t) => Math.pow(1 - Math.pow(t, 1.9), 0.62) * (1 - 0.05 * Math.sin(t * 9)); // 下から t の高さでの、山の半分の幅（0〜1）
/** 小鳥のとまる所（板の左上から見た割合） */
export const HAY_TOP = [[0.41, 0.17], [0.66, 0.24]];
/** @param {any} g @param {number} W @param {number} H @param {boolean} fork */
export function hayArt(g, W, H, fork) {
  const r = rnd(fork ? 41 : 58), K = W / 200, T = H / K, cx = 100, base = T - 5, ht = T - 20, hw = 95; g.save(); g.scale(K, K); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#5b4838'; g.lineWidth = 5.4; g.beginPath(); g.moveTo(cx + 1, 3); g.lineTo(cx, 34); g.stroke(); g.strokeStyle = '#9a8062'; g.lineWidth = 3.6; g.stroke(); // まん中の棒
  const edge = [], N = 46; for (let i = 0; i <= N; i++) { const t = i / N; edge.push([cx - hw * wide(t) + (r() - 0.5) * 3, base - ht * t]); } for (let i = N; i >= 0; i--) { const t = i / N; edge.push([cx + hw * wide(t) + (r() - 0.5) * 3, base - ht * t]); }
  const body = () => { g.beginPath(); edge.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  const straw = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ l, /** @type {string} */ c, /** @type {number} */ w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 2, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const C = ['#8d7443', '#a98f58', '#bfa66c', '#d3bd86', '#e3d2a2', '#9c9058'], fall = (/** @type {number} */ u) => Math.PI / 2 - u * 0.75; // 草は、てっぺんから外へ流れおちる
  for (let i = 0; i < 260; i++) { const t = r() * 0.97, s = r() < 0.5 ? -1 : 1, x = cx + s * hw * wide(t) * (0.93 + r() * 0.06); straw(x, base - ht * t, fall(s) + (r() - 0.5) * 0.9, 4 + r() * 7, C[(r() * 4) | 0], 0.7 + r() * 0.6); } // ふちからはみ出す草
  body(); g.fillStyle = '#b49a62'; g.fill(); g.save(); g.clip();
  for (let i = 0; i < 2900; i++) { const t = Math.pow(r(), 1.15), u = r() * 2 - 1; straw(cx + u * hw * wide(t), base - ht * t - 3, fall(u) + (r() - 0.5) * 1.1, 6 + r() * 13, C[(r() * C.length) | 0], 0.5 + r() * 0.9); }
  for (let k = 1; k < 5; k++) { const t = k / 5.2, w = hw * wide(t), y = base - ht * t; for (let i = 0; i < w * 1.1; i++) { const u = r() * 2 - 1; straw(cx + u * w, y + 9 * (1 - u * u) + (r() - 0.5) * 5, fall(u) + (r() - 0.5) * 0.6, 4 + r() * 6, 'rgba(84,62,36,.38)', 0.8); } } // 積んだ段のかげ
  const sh = g.createLinearGradient(cx - hw, 0, cx + hw, 0); sh.addColorStop(0, 'rgba(255,244,206,.24)'); sh.addColorStop(0.4, 'rgba(255,244,206,.06)'); sh.addColorStop(1, 'rgba(58,42,56,.44)'); g.fillStyle = sh; g.fillRect(0, 0, 200, T);
  const lo = g.createLinearGradient(0, base - 22, 0, base); lo.addColorStop(0, 'rgba(58,42,46,0)'); lo.addColorStop(1, 'rgba(58,42,46,.36)'); g.fillStyle = lo; g.fillRect(0, base - 22, 200, 30); g.restore();
  for (let i = 0; i < 120; i++) straw(4 + r() * 190, base - 1 + r() * 4, (r() - 0.5) * 0.7, 4 + r() * 9, C[(r() * C.length) | 0], 0.6 + r() * 0.7); // 根もとにちった草
  for (const [x0, a] of [[cx, 0]]) { g.strokeStyle = '#7d6848'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(x0, 22 + a, 9, 3.2, 0, 0.1, 3.04); g.stroke(); } // てっぺんをしばった縄
  if (fork) { g.save(); g.translate(41, base + 1); g.rotate(0.24); const L = T * 0.66; // 立てかけた三つまたのフォーク
    for (const [c, w] of /** @type {[string, number][]} */ ([['#4c3a2c', 4.6], ['#a1835f', 3]])) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L); g.stroke(); for (const s of [-1, 0, 1]) { g.lineWidth = w * 0.72; g.beginPath(); g.moveTo(0, -L + 4); g.quadraticCurveTo(s * 9, -L - 2, s * 8.4, -L - 25); g.stroke(); } }
    g.restore(); }
  g.restore();
}
