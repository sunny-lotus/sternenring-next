// @ts-check
// 家の奥の壁の飾り（2026-12-11 779-573）：額に入れた風景画・つぎはぎの布・花のリース・玉ねぎととうもろこしのつり飾り。
// 額の中の風景は美術室の絵。額と、ほかの3つは、つなぎの絵（依頼_家の壁の飾りの絵_美術室.md）
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 大きさ（横・縦のマス） @type {Record<string, [number, number]>} */
export const HOME_ART_SIZE = { paint: [1.8, 1.43], quilt: [2.0, 1.65], wreath: [1.4, 1.4], braid: [1.9, 1.6] };
/** @param {any} g @param {number} W @param {number} H @param {string} kind @param {number} n 色や並びの番号 @param {any} [im] 額の中の絵 */
export function homeWallArt(g, W, H, kind, n, im) {
  const r = rnd(31 + n * 17), ink = 'rgba(72,54,42,.8)', u = Math.min(W, H); g.lineCap = g.lineJoin = 'round';
  const shade = (/** @type {() => void} */ f) => { g.save(); g.shadowColor = 'rgba(52,38,34,.42)'; g.shadowBlur = u * 0.035; g.shadowOffsetX = u * 0.018; g.shadowOffsetY = u * 0.03; f(); g.restore(); };
  if (kind === 'paint') {
    const x = W * 0.07, y = H * 0.13, w = W * 0.86, h = H * 0.79, f = u * 0.075;
    g.strokeStyle = ink; g.lineWidth = u * 0.009; g.beginPath(); g.moveTo(W * 0.3, y); g.lineTo(W / 2, H * 0.03); g.lineTo(W * 0.7, y); g.stroke(); g.fillStyle = '#6a5a4a'; g.beginPath(); g.arc(W / 2, H * 0.03, u * 0.016, 0, 7); g.fill();
    shade(() => { g.fillStyle = '#8f7354'; g.fillRect(x, y, w, h); });
    for (const [p, c] of /** @type {[number[][], string][]} */ ([[[[x, y], [x + w, y], [x + w - f, y + f], [x + f, y + f]], '#a98a66'], [[[x, y], [x + f, y + f], [x + f, y + h - f], [x, y + h]], '#9a7c5a'], [[[x + w, y], [x + w, y + h], [x + w - f, y + h - f], [x + w - f, y + f]], '#856a4e'], [[[x, y + h], [x + f, y + h - f], [x + w - f, y + h - f], [x + w, y + h]], '#7a6048']])) {
      g.fillStyle = c; g.beginPath(); p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(72,54,42,.5)'; g.lineWidth = u * 0.005; g.stroke(); }
    for (let i = 0; i < 46; i++) { const top = i % 2, a = x + r() * w * 0.9, b = (top ? y : y + h - f) + f * (0.15 + r() * 0.7); g.strokeStyle = r() < 0.5 ? 'rgba(70,50,36,.22)' : 'rgba(255,236,200,.2)'; g.lineWidth = u * 0.004; g.beginPath(); g.moveTo(a, b); g.lineTo(a + w * 0.08, b + (r() - 0.5) * 2); g.stroke(); }
    const ix = x + f, iy = y + f, iw = w - f * 2, ih = h - f * 2, m = u * 0.035; g.fillStyle = '#efe6d2'; g.fillRect(ix, iy, iw, ih);
    if (im) { const sw = im.width * 0.86, sh = sw * (ih - m * 2) / (iw - m * 2); g.drawImage(im, im.width * 0.07, Math.min(im.height - sh, im.height * 0.14), sw, sh, ix + m, iy + m, iw - m * 2, ih - m * 2); }
    g.strokeStyle = 'rgba(72,54,42,.55)'; g.lineWidth = u * 0.006; g.strokeRect(ix + m, iy + m, iw - m * 2, ih - m * 2); g.strokeStyle = ink; g.strokeRect(ix, iy, iw, ih); g.strokeRect(x, y, w, h);
    const q = g.createLinearGradient(0, iy, 0, iy + ih * 0.2); q.addColorStop(0, 'rgba(50,36,30,.3)'); q.addColorStop(1, 'rgba(50,36,30,0)'); g.fillStyle = q; g.fillRect(ix, iy, iw, ih * 0.2); // 額の内がわの影
  } else if (kind === 'quilt') {
    const x = W * 0.09, y = H * 0.13, w = W * 0.82, h = H * 0.8, c = 6, l = 5, cw = w / c, ch = h / l, C = [['#b98476', '#d9c39a', '#8b9a80', '#8793a8', '#c9a878'], ['#8793a8', '#d8c8a8', '#a88aa0', '#8b9a80', '#b98476']][n % 2];
    shade(() => { g.fillStyle = '#cdb994'; g.fillRect(x, y, w, h); });
    for (let j = 0; j < l; j++) for (let i = 0; i < c; i++) { const a = x + i * cw, b = y + j * ch, k = C[(i * 2 + j * 3) % 5], k2 = C[(i * 2 + j * 3 + 2) % 5]; g.fillStyle = k; g.fillRect(a, b, cw, ch);
      if ((i + j) % 2) { g.fillStyle = k2; g.beginPath(); g.moveTo(a, b); g.lineTo(a + cw, b); g.lineTo((i % 2) ? a : a + cw, b + ch); g.fill(); } else { g.fillStyle = 'rgba(250,240,216,.6)'; for (let d = 0; d < 9; d++) { g.beginPath(); g.arc(a + cw * (0.2 + (d % 3) * 0.3), b + ch * (0.2 + Math.floor(d / 3) * 0.3), u * 0.008, 0, 7); g.fill(); } }
      const s = g.createLinearGradient(a, b, a + cw, b + ch); s.addColorStop(0, 'rgba(255,248,230,.22)'); s.addColorStop(1, 'rgba(70,50,50,.16)'); g.fillStyle = s; g.fillRect(a, b, cw, ch); // ふくらみ
      g.setLineDash([u * 0.012, u * 0.01]); g.strokeStyle = 'rgba(250,242,224,.75)'; g.lineWidth = u * 0.005; g.strokeRect(a + cw * 0.07, b + ch * 0.08, cw * 0.86, ch * 0.84); g.setLineDash([]); g.strokeStyle = 'rgba(80,60,52,.35)'; g.lineWidth = u * 0.005; g.strokeRect(a, b, cw, ch); }
    g.strokeStyle = '#a77f68'; g.lineWidth = u * 0.03; g.strokeRect(x + u * 0.012, y + u * 0.012, w - u * 0.024, h - u * 0.024); g.strokeStyle = ink; g.lineWidth = u * 0.006; g.strokeRect(x, y, w, h);
    g.fillStyle = '#8f7354'; g.beginPath(); g.roundRect(W * 0.03, H * 0.085, W * 0.94, H * 0.04, H * 0.02); g.fill(); g.stroke(); for (let i = 0; i < 7; i++) { g.fillStyle = '#cdb994'; const a = x + w * (0.04 + i * 0.145); g.fillRect(a, H * 0.075, w * 0.045, H * 0.07); g.strokeRect(a, H * 0.075, w * 0.045, H * 0.07); } // 木の棒と、布の輪
  } else if (kind === 'wreath') {
    const x = W / 2, y = H * 0.55, R = u * 0.31;
    shade(() => { g.strokeStyle = '#8a7258'; g.lineWidth = u * 0.06; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); });
    for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = R + (r() - 0.5) * u * 0.07; g.strokeStyle = ['#6f5a44', '#a58b6a', '#8a7258'][i % 3]; g.lineWidth = u * 0.008; g.beginPath(); g.arc(x, y, d, a, a + 0.5); g.stroke(); } // 巻いたつる
    const leaf = (/** @type {number} */ a, /** @type {number} */ d, /** @type {string} */ c, /** @type {number} */ L) => { g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); g.rotate(a + 1.1 + (r() - 0.5) * 1.3); g.fillStyle = c; g.beginPath(); g.ellipse(L * 0.6, 0, L, L * 0.34, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(62,70,50,.45)'; g.lineWidth = u * 0.004; g.stroke(); g.beginPath(); g.moveTo(-L * 0.3, 0); g.lineTo(L * 1.4, 0); g.stroke(); g.restore(); };
    for (let i = 0; i < 64; i++) leaf(i / 64 * 6.28, R + (r() - 0.5) * u * 0.1, ['#8b9a78', '#7d8c70', '#a3a884', '#6f7f68'][i % 4], u * (0.032 + r() * 0.018));
    const P = [['#b7889a', '#d6b8a8', '#c9a35a'], ['#8a84ac', '#d9cfae', '#b98476']][n % 2];
    for (let i = 0; i < 17; i++) { const a = 0.35 + i / 17 * 6.28 + (r() - 0.5) * 0.2, d = R + (r() - 0.5) * u * 0.06, fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d, s = u * (0.018 + r() * 0.016); g.strokeStyle = 'rgba(86,58,56,.45)'; g.lineWidth = u * 0.003; for (let k = 0; k < 6; k++) { g.fillStyle = P[i % 3]; g.beginPath(); g.ellipse(fx + Math.cos(k * 1.047) * s, fy + Math.sin(k * 1.047) * s, s * 0.8, s * 0.6, k * 1.047, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#8f6f46'; g.beginPath(); g.arc(fx, fy, s * 0.55, 0, 7); g.fill(); }
    g.strokeStyle = '#a8705e'; g.fillStyle = '#b98476'; g.lineWidth = u * 0.018; g.beginPath(); g.moveTo(x, y - R); g.lineTo(x, H * 0.04); g.stroke(); // つりひもと、下のリボン
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y + R); g.quadraticCurveTo(x + s * u * 0.12, y + R - u * 0.1, x + s * u * 0.12, y + R + u * 0.01); g.quadraticCurveTo(x + s * u * 0.08, y + R + u * 0.05, x, y + R); g.fill(); g.lineWidth = u * 0.005; g.strokeStyle = ink; g.stroke(); g.beginPath(); g.moveTo(x, y + R); g.lineTo(x + s * u * 0.075, y + R + u * 0.125); g.lineTo(x + s * u * 0.035, y + R + u * 0.13); g.closePath(); g.fill(); g.stroke(); }
  } else if (kind === 'braid') {
    const y0 = H * 0.1; g.fillStyle = '#8f7354'; shade(() => { g.beginPath(); g.roundRect(W * 0.05, y0 - H * 0.025, W * 0.9, H * 0.05, H * 0.02); g.fill(); }); g.strokeStyle = ink; g.lineWidth = u * 0.006; g.stroke();
    for (let s = 0; s < 4; s++) { const x = W * (0.17 + s * 0.22), corn = (s + n) % 2, len = H * (0.62 + r() * 0.14); g.strokeStyle = '#a58f66'; g.lineWidth = u * 0.026; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + len * 0.82); g.stroke();
      for (let i = 0; i < 24; i++) { g.strokeStyle = i % 2 ? '#c8b285' : '#8f7a54'; g.lineWidth = u * 0.007; const y = y0 + len * 0.82 * i / 24; g.beginPath(); g.moveTo(x - u * 0.014, y); g.lineTo(x + u * 0.014, y + u * 0.024); g.stroke(); }
      for (let k = 0; k < 5; k++) for (const d of [-1, 1]) { const px = x + d * u * 0.05, py = y0 + len * (0.2 + k * 0.17) + (d > 0 ? u * 0.03 : 0); g.save(); g.translate(px, py); g.rotate(-d * (corn ? 0.35 : 0.25));
        if (corn) { shade(() => { g.fillStyle = '#cfa653'; g.beginPath(); g.ellipse(0, u * 0.035, u * 0.027, u * 0.072, 0, 0, 7); g.fill(); }); g.fillStyle = 'rgba(138,96,40,.4)'; for (let q = 0; q < 8; q++) for (const z of [-1, 0, 1]) { g.beginPath(); g.arc(z * u * 0.013, u * (-0.018 + q * 0.015), u * 0.004, 0, 7); g.fill(); } g.fillStyle = '#b9ad7c'; g.beginPath(); g.ellipse(0, -u * 0.025, u * 0.026, u * 0.024, 0, 0, 7); g.fill(); g.strokeStyle = ink; g.lineWidth = u * 0.004; g.beginPath(); g.ellipse(0, u * 0.035, u * 0.027, u * 0.072, 0, 0, 7); g.stroke(); }
        else { const c = ['#c08a5a', '#b87c62', '#d0a872'][(k + s) % 3]; shade(() => { g.fillStyle = c; g.beginPath(); g.ellipse(0, u * 0.03, u * 0.046, u * 0.042, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-u * 0.018, 0); g.lineTo(0, -u * 0.042); g.lineTo(u * 0.018, 0); g.fill(); }); g.strokeStyle = 'rgba(104,62,40,.5)'; g.lineWidth = u * 0.004; for (const z of [-0.6, 0, 0.6]) { g.beginPath(); g.ellipse(0, u * 0.03, u * 0.046 * Math.abs(z) + 0.5, u * 0.042, 0, z < 0 ? 1.57 : -1.57, z < 0 ? 4.71 : 1.57); g.stroke(); } g.strokeStyle = ink; g.beginPath(); g.ellipse(0, u * 0.03, u * 0.046, u * 0.042, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,244,220,.35)'; g.beginPath(); g.ellipse(-u * 0.016, u * 0.016, u * 0.012, u * 0.016, 0.5, 0, 7); g.fill(); }
        g.restore(); } }
  }
}
