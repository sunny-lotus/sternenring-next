// @ts-check
// 丘の画架（2026-12-11 779-565）：描きかけの風景画をのせた画架と、いす・絵の具箱。夜は布をかける。つなぎの絵（依頼_丘の画架の絵_美術室.md）。160×170 のますで描く
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 小さな下絵をとめる所（左上から見た割合）と、小鳥のとまる画架のてっぺん */
export const EASEL_PIN = [0.083, 0.415], EASEL_TOP = [0.4, 0.035];
/** @param {any} g @param {number} W @param {number} H @param {any} im 描きかけの絵 @param {boolean} day */
export function easelArt(g, W, H, im, day) {
  const r = rnd(23), ink = 'rgba(66,50,40,.75)'; g.save(); g.scale(W / 160, H / 170); g.lineCap = g.lineJoin = 'round';
  const poly = (/** @type {number[][]} */ p, /** @type {string} */ c, lw = 0.9, n = 0) => { const f = () => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); }; f(); g.fillStyle = c; g.fill();
    if (n) { g.save(); g.clip(); const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), up = y1 - y0 > x1 - x0, a = [(p[3] ?? p[2])[0] - p[0][0], (p[3] ?? p[2])[1] - p[0][1]], q = Math.hypot(a[0], a[1]) || 1; for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = 5 + r() * 11, d = up ? [a[0] / q, a[1] / q] : [1, 0]; g.strokeStyle = r() < 0.5 ? 'rgba(70,52,40,.34)' : 'rgba(206,184,150,.36)'; g.lineWidth = 0.4 + r() * 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d[0] * l, y + d[1] * l); g.stroke(); } g.restore(); }
    f(); g.strokeStyle = ink; g.lineWidth = lw; g.stroke(); };
  poly([[62, 20], [66, 20], [72, 160], [67, 160]], '#6e5c4a', 0.8, 40); // うしろの脚
  poly([[60, 8], [64.5, 8], [27, 168], [21, 168]], '#93795c', 0.9, 60); poly([[63.5, 8], [68, 8], [107, 168], [101, 168]], '#8c7256', 0.9, 60); poly([[61.5, 6], [66.5, 6], [66.5, 22], [61.5, 22]], '#9a8064', 0.9, 12);
  const x = 18, y = 22, w = 92, h = 69;
  g.fillStyle = 'rgba(40,32,40,.3)'; g.fillRect(x + 3, y + 3, w, h); g.fillStyle = '#e6dcc6'; g.fillRect(x, y, w, h); if (im) g.drawImage(im, x + 1.4, y + 1.4, w - 2.8, h - 2.8); g.strokeStyle = ink; g.lineWidth = 0.9; g.strokeRect(x, y, w, h);
  if (!day) { // 夜つゆよけの布
    const f = () => { g.beginPath(); g.moveTo(x - 3, y - 2); g.quadraticCurveTo(x + w / 2, y - 6, x + w + 3, y - 2); g.lineTo(x + w + 5, y + h - 10); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(x + w + 5 - (i * 2 + 1) * (w + 10) / 18, y + h - (i % 2 ? 2 : 10), x + w + 5 - (i * 2 + 2) * (w + 10) / 18, y + h - 8 + (i % 3) * 2); g.closePath(); };
    f(); g.fillStyle = '#b9ad98'; g.fill(); g.save(); g.clip(); for (let i = 0; i < 9; i++) { const a = x + (i + 0.4) * w / 8.4, q = g.createLinearGradient(a - 5, 0, a + 6, 0); q.addColorStop(0, 'rgba(84,72,70,0)'); q.addColorStop(0.5, 'rgba(84,72,70,.36)'); q.addColorStop(0.7, 'rgba(242,232,210,.3)'); q.addColorStop(1, 'rgba(242,232,210,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(a - 1, y - 6); g.lineTo(a + 2, y - 6); g.lineTo(a + 7, y + h); g.lineTo(a - 6, y + h); g.fill(); } g.restore(); f(); g.strokeStyle = ink; g.lineWidth = 0.9; g.stroke(); }
  poly([[12, 91], [116, 91], [116, 96.5], [12, 96.5]], '#a1876a', 0.9, 34); poly([[30, 128], [98, 128], [99, 132], [29, 132]], '#846c52', 0.8, 22); // 受け木と横木
  if (day) for (const [bx, c, a] of /** @type {[number,string,number][]} */ ([[86, '#7c5a44', 0.12], [92, '#4e6478', -0.1], [98, '#8a6a48', 0.2]])) { g.save(); g.translate(bx, 91); g.rotate(a); g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -12); g.stroke(); g.strokeStyle = '#b8b0a4'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, -14); g.stroke(); g.strokeStyle = '#5a4438'; g.beginPath(); g.moveTo(0, -14.4); g.lineTo(0, -17); g.stroke(); g.restore(); } // 筆
  for (const p of [[[121, 136], [125, 136], [121, 168], [116.6, 168]], [[148, 136], [152, 136], [156.4, 168], [152, 168]], [[134, 136], [138, 136], [138, 165], [134, 165]]]) poly(p, '#7e684f', 0.8, 16); poly([[115, 131], [157, 131], [155, 137], [117, 137]], '#9c8264', 0.9, 24); // 丸いす
  poly([[121, 117], [150, 117], [150, 131], [121, 131]], '#8b6a4e', 0.9, 26); poly([[121, 117], [150, 117], [154, 104], [125, 104]], '#a3866a', 0.9, 20); // 開いた絵の具箱
  if (day) { ['#a4584c', '#c49a52', '#6f8a5c', '#5c7c9a', '#8a6a8c', '#d8cbb0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.ellipse(128 + i * 4.2, 111, 1.7, 2.3, 0.2, 0, 7); g.fill(); g.strokeStyle = 'rgba(60,44,40,.5)'; g.lineWidth = 0.4; g.stroke(); });
    g.fillStyle = 'rgba(170,196,204,.75)'; g.beginPath(); g.roundRect(150.4, 121, 7, 10, 1.4); g.fill(); g.strokeStyle = 'rgba(84,96,104,.8)'; g.lineWidth = 0.7; g.stroke(); } // 筆を洗う水
  g.restore();
}
/** とめた小さな下絵（鉛筆の町なみ） @param {any} g @param {number} W @param {number} H */
export function sketchArt(g, W, H) {
  const r = rnd(9); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(96,84,80,.8)'; g.lineWidth = W * 0.018; g.lineJoin = 'round'; const b = H * 0.78;
  g.beginPath(); g.moveTo(W * 0.08, b); for (const [x, y] of [[0.08, 0.6], [0.18, 0.5], [0.28, 0.6], [0.28, 0.66], [0.38, 0.66], [0.38, 0.34], [0.45, 0.16], [0.52, 0.34], [0.52, 0.62], [0.66, 0.52], [0.8, 0.62], [0.8, 0.78]]) g.lineTo(W * x, H * y); g.stroke();
  for (let i = 0; i < 16; i++) { const x = W * (0.1 + r() * 0.76), y = H * (0.66 + r() * 0.1); g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x - W * 0.05, y + H * 0.06); g.stroke(); } g.globalAlpha = 1; g.strokeStyle = 'rgba(80,64,56,.7)'; g.strokeRect(0, 0, W, H);
}
