// @ts-check
// 家の入口まわり（2026-12-11 779-574）：扉の内がわの、わらの靴ふきマット・ぬいだ長靴・ほうきと杖を立てたつぼ。つなぎの絵（依頼_家の入口の小物の絵_美術室.md）
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 大きさ（横・縦のマス） @type {Record<string, [number, number]>} */
export const ENTRY_SIZE = { mat: [1.6, 0.85], boots: [0.66, 0.51], jar: [0.66, 1.32] };
const INK = 'rgba(66,50,40,.8)';
/** @param {any} g @param {number} W @param {number} H @param {string} kind @param {number} n 色の番号 */
export function entryArt(g, W, H, kind, n) {
  draw(g, W, H, kind, n); g.save(); g.globalCompositeOperation = 'source-atop'; // 家具の水彩になじむように、灰色がかった茶をうすく重ね、むらをつける
  g.fillStyle = kind === 'mat' ? 'rgba(176,160,142,.46)' : kind === 'boots' ? 'rgba(112,96,90,.5)' : 'rgba(150,136,124,.42)'; g.fillRect(0, 0, W, H);
  const r = rnd(7 + n); for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, k = W * (0.06 + r() * 0.14), q = g.createRadialGradient(x, y, 0, x, y, k), c = i % 2 ? '255,248,232' : '84,66,62'; q.addColorStop(0, `rgba(${c},.13)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - k, y - k, k * 2, k * 2); }
  g.restore();
}
/** @param {any} g @param {number} W @param {number} H @param {string} kind @param {number} n */
function draw(g, W, H, kind, n) {
  const r = rnd(41 + n * 13); g.lineCap = g.lineJoin = 'round';
  if (kind === 'mat') { // 上から見た絵。わらを編んだ目と、両はしのふさ
    const x = W * 0.06, y = H * 0.08, w = W * 0.88, h = H * 0.84, C = ['#8d6a5a', '#6f7d66', '#6d7890'][n % 3];
    for (let i = 0; i < 46; i++) for (const s of [0, 1]) { const a = y + h * i / 45; g.strokeStyle = i % 2 ? '#b79c70' : '#8f7650'; g.lineWidth = H * 0.009; g.beginPath(); g.moveTo(s ? x + w : x, a); g.lineTo((s ? x + w : x) + (s ? 1 : -1) * W * (0.025 + r() * 0.025), a + (r() - 0.5) * 5); g.stroke(); }
    g.fillStyle = '#b79a6c'; g.beginPath(); g.roundRect(x, y, w, h, H * 0.03); g.fill(); g.save(); g.clip();
    for (let j = 0; j < 22; j++) for (let i = 0; i < 52; i++) { const a = x + (i + (j % 2) * 0.5) * w / 52, b = y + j * h / 22, v = r(); g.strokeStyle = v < 0.35 ? 'rgba(122,94,58,.3)' : v < 0.7 ? 'rgba(212,186,138,.32)' : 'rgba(160,130,86,.28)'; g.lineWidth = h / 34; g.beginPath(); g.moveTo(a, b + h / 88); g.lineTo(a + w / 70, b + h / 28); g.stroke(); }
    for (const [t, k] of [[0.09, 0.05], [0.17, 0.018], [0.81, 0.018], [0.86, 0.05]]) { g.globalAlpha = 0.72; g.fillStyle = C; g.fillRect(x + w * t, y, w * k, h); } g.globalAlpha = 1;
    const q = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.34); q.addColorStop(0, 'rgba(94,72,52,.3)'); q.addColorStop(1, 'rgba(94,72,52,0)'); g.fillStyle = q; g.fillRect(x, y, w, h); g.restore(); // まん中は踏まれて少し暗い
    g.strokeStyle = INK; g.lineWidth = H * 0.01; g.beginPath(); g.roundRect(x, y, w, h, H * 0.03); g.stroke(); return;
  }
  if (kind === 'boots') {
    const C = [['#7d5f49', '#94745a'], ['#62594f', '#7a7062'], ['#86604a', '#a27a5c']][n % 3];
    for (const [dx, dy, dark] of [[0.12, -0.05, 1], [-0.06, 0, 0]]) { g.save(); g.translate(W * dx, H * dy);
      const path = () => { g.beginPath(); g.moveTo(W * 0.2, H * 0.14); g.lineTo(W * 0.5, H * 0.12); g.quadraticCurveTo(W * 0.49, H * 0.42, W * 0.54, H * 0.58); g.quadraticCurveTo(W * 0.78, H * 0.62, W * 0.82, H * 0.82); g.lineTo(W * 0.82, H * 0.9); g.lineTo(W * 0.18, H * 0.9); g.quadraticCurveTo(W * 0.25, H * 0.5, W * 0.2, H * 0.14); g.closePath(); };
      path(); const q = g.createLinearGradient(W * 0.2, 0, W * 0.75, 0); q.addColorStop(0, C[0]); q.addColorStop(0.45, C[1]); q.addColorStop(1, C[0]); g.fillStyle = q; g.fill(); g.save(); g.clip(); if (dark) { g.fillStyle = 'rgba(48,34,30,.34)'; g.fillRect(0, 0, W, H); }
      for (let i = 0; i < 26; i++) { const a = W * (0.18 + r() * 0.6), b = H * (0.15 + r() * 0.7); g.strokeStyle = r() < 0.5 ? 'rgba(56,38,30,.2)' : 'rgba(238,214,180,.2)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + W * 0.04, b + 4, a + W * 0.09, b - 2); g.stroke(); }
      g.strokeStyle = 'rgba(56,38,30,.5)'; g.lineWidth = 2; for (const [a, b] of [[0.5, 0.53], [0.46, 0.61]]) { g.beginPath(); g.moveTo(W * 0.24, H * (a + 0.03)); g.quadraticCurveTo(W * 0.38, H * (b + 0.05), W * 0.56, H * b); g.stroke(); } g.restore(); // くるぶしのしわ
      path(); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke();
      g.fillStyle = '#4e4038'; g.beginPath(); g.roundRect(W * 0.17, H * 0.87, W * 0.67, H * 0.06, 4); g.fill(); g.stroke(); // 靴の底
      g.fillStyle = '#3c302c'; g.beginPath(); g.ellipse(W * 0.35, H * 0.135, W * 0.15, H * 0.035, -0.03, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#b39a7a'; g.beginPath(); g.moveTo(W * 0.2, H * 0.14); g.quadraticCurveTo(W * 0.35, H * 0.2, W * 0.5, H * 0.13); g.lineTo(W * 0.497, H * 0.2); g.quadraticCurveTo(W * 0.35, H * 0.27, W * 0.21, H * 0.21); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    return;
  }
  // つぼ：ほうき（さかさ）と杖
  const u = W, by = H * 0.985, ty = H * 0.62;
  const stick = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {string} */ c) => { g.strokeStyle = INK; g.lineWidth = u * 0.05; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = c; g.lineWidth = u * 0.034; g.stroke(); g.strokeStyle = 'rgba(255,236,204,.3)'; g.lineWidth = u * 0.008; g.beginPath(); g.moveTo(x0 - u * 0.008, y0); g.lineTo(x1 - u * 0.008, y1); g.stroke(); };
  stick(u * 0.56, ty + 8, u * 0.68, H * 0.3, '#8a6c50'); const bx = u * 0.69, b0 = H * 0.31;
  for (let i = 0; i < 70; i++) { const t = r(), s = r() - 0.5; g.strokeStyle = ['#b09a72', '#9c8660', '#c4b088', '#877352'][i % 4]; g.lineWidth = u * 0.011; g.beginPath(); g.moveTo(bx + s * u * 0.07, b0); g.quadraticCurveTo(bx + s * u * 0.2, b0 - H * 0.1, bx + u * 0.03 + s * u * 0.36, b0 - H * (0.2 + t * 0.07)); g.stroke(); }
  g.strokeStyle = '#8f5f52'; g.lineWidth = u * 0.022; for (const k of [0, 0.022, 0.06]) { g.beginPath(); g.moveTo(bx - u * (0.05 + k * 0.5), b0 - H * k); g.lineTo(bx + u * (0.06 + k * 0.5), b0 - H * k); g.stroke(); }
  stick(u * 0.42, ty + 8, u * 0.3, H * 0.27, '#75563f'); g.strokeStyle = INK; g.lineWidth = u * 0.05; const hook = () => { g.beginPath(); g.moveTo(u * 0.3, H * 0.275); g.quadraticCurveTo(u * 0.275, H * 0.2, u * 0.17, H * 0.215); g.quadraticCurveTo(u * 0.12, H * 0.225, u * 0.125, H * 0.255); g.stroke(); }; hook(); g.strokeStyle = '#75563f'; g.lineWidth = u * 0.034; hook();
  const pot = () => { g.beginPath(); g.moveTo(u * 0.3, ty); g.quadraticCurveTo(u * 0.36, ty + H * 0.04, u * 0.22, ty + H * 0.12); g.quadraticCurveTo(u * 0.13, ty + H * 0.24, u * 0.31, by); g.lineTo(u * 0.69, by); g.quadraticCurveTo(u * 0.87, ty + H * 0.24, u * 0.78, ty + H * 0.12); g.quadraticCurveTo(u * 0.64, ty + H * 0.04, u * 0.7, ty); g.closePath(); };
  const P = [['#8a7a6c', '#b3a290', '#7f9aa0'], ['#93705a', '#b9937a', '#d3c0a0'], ['#7b8378', '#a3a99a', '#c9b48c']][n % 3]; pot(); const q = g.createLinearGradient(u * 0.17, 0, u * 0.83, 0); q.addColorStop(0, P[0]); q.addColorStop(0.35, P[1]); q.addColorStop(1, P[0]); g.fillStyle = q; g.fill(); g.save(); g.clip();
  g.globalAlpha = 0.7; g.strokeStyle = P[2]; g.lineWidth = H * 0.012; for (const k of [0.13, 0.2]) { g.beginPath(); g.moveTo(0, ty + H * k); g.quadraticCurveTo(u / 2, ty + H * (k + 0.025), u, ty + H * k); g.stroke(); } g.globalAlpha = 1;
  for (let i = 0; i < 60; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,46,40,.14)' : 'rgba(255,244,222,.14)'; g.beginPath(); g.ellipse(r() * u, ty + r() * H * 0.38, 2 + r() * 7, 2 + r() * 4, r(), 0, 7); g.fill(); } g.restore();
  pot(); g.strokeStyle = INK; g.lineWidth = u * 0.012; g.stroke(); g.fillStyle = '#453830'; g.beginPath(); g.ellipse(u / 2, ty, u * 0.2, H * 0.014, 0, Math.PI, 7); g.fill(); g.strokeStyle = P[1]; g.lineWidth = u * 0.03; g.beginPath(); g.ellipse(u / 2, ty, u * 0.2, H * 0.016, 0, 0, Math.PI); g.stroke();
}
