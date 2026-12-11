// @ts-check
// 草原の小さな池（2026-12-11 779-559）：上から見た水面の絵。美術室の絵が届くまでのつなぎ（依頼_草原の池の絵_美術室.md）
/** いびつな丸の輪郭。k＝大きさ（1＝岸のふち） @param {any} g @param {number} W @param {number} H @param {number} k */
function shore(g, W, H, k) {
  g.beginPath();
  for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, r = k * (0.9 + 0.045 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 5 + 2.2) + 0.015 * Math.sin(a * 9)); g[i ? 'lineTo' : 'moveTo'](W / 2 + Math.cos(a) * r * W / 2, H / 2 + Math.sin(a) * r * H / 2); }
  g.closePath();
}
/** @param {any} g @param {number} W @param {number} H @param {boolean} day */
export function pondArt(g, W, H, day) {
  const fill = (/** @type {number} */ k, /** @type {any} */ c) => { shore(g, W, H, k); g.fillStyle = c; g.fill(); };
  g.save(); g.filter = 'blur(7px)'; fill(1.0, day ? 'rgba(78,74,46,.75)' : 'rgba(26,26,24,.8)'); g.restore(); // ぬれた土のふち
  fill(0.94, day ? '#7c7656' : '#25261f');
  const sky = g.createLinearGradient(0, 0, 0, H); // 奥は森がうつって暗く、手前は空がうつって明るい
  for (const [p, c] of /** @type {[number,string][]} */ (day ? [[0, '#54665a'], [0.28, '#74867f'], [0.6, '#9dacae'], [1, '#bcc7c6']] : [[0, '#1c2324'], [0.3, '#262e36'], [0.65, '#343d4b'], [1, '#434d5e']])) sky.addColorStop(p, c);
  fill(0.89, sky); g.save(); shore(g, W, H, 0.89); g.clip();
  g.filter = 'blur(5px)'; // うつりこむ木：奥の岸から手前へのびる、にじんだ縦の影
  for (let i = 0; i < 11; i++) { const x = W * (0.06 + i * 0.088 + 0.02 * Math.sin(i * 4.1)), h = H * (0.36 + 0.16 * Math.sin(i * 2.7)); g.fillStyle = day ? 'rgba(52,78,62,.34)' : 'rgba(6,12,16,.45)'; g.beginPath(); g.ellipse(x, H * 0.06, W * 0.042, h, 0, 0, 7); g.fill(); }
  g.filter = 'none'; g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const x = W * (0.1 + (i * 0.377) % 0.8), y = H * (0.2 + (i * 0.233) % 0.7), l = W * (0.02 + (i % 4) * 0.011); g.strokeStyle = day ? 'rgba(240,250,252,.4)' : 'rgba(150,176,220,.16)'; g.lineWidth = 2 + (i % 2); g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x, y - 3, x + l, y); g.stroke(); }
  g.restore();
  for (const [u, v, s, rot, fl] of /** @type {number[][]} */ ([[0.2, 0.46, 1, 0.5, 0], [0.275, 0.56, 0.8, 2.4, 1], [0.17, 0.62, 0.7, 4, 0], [0.75, 0.34, 0.8, 1.2, 0], [0.82, 0.44, 1, 3.4, 1], [0.72, 0.74, 0.75, 5.2, 0]])) { // すいれんの葉と花
    const x = W * u, y = H * v, rx = W * 0.042 * s, ry = H * 0.066 * s;
    g.fillStyle = day ? 'rgba(40,66,62,.4)' : 'rgba(4,8,12,.5)'; g.beginPath(); g.ellipse(x + 3, y + 6, rx, ry, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(x, y); for (let i = 0; i <= 30; i++) { const a = rot + 0.28 + i / 30 * (Math.PI * 2 - 0.56); g.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry); } g.closePath(); g.fillStyle = day ? '#6f8f56' : '#2b3d36'; g.fill(); g.strokeStyle = day ? '#4c6a40' : '#1a2824'; g.lineWidth = 2; g.stroke();
    for (let i = 0; i < 5; i++) { const a = rot + 0.8 + i * 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rx * 0.8, y + Math.sin(a) * ry * 0.8); g.lineWidth = 1; g.stroke(); }
    if (fl) for (let r = 0; r < 2; r++) for (let i = 0; i < 8 - r * 2; i++) { const a = i / (8 - r * 2) * Math.PI * 2 + r * 0.4, q = (1 - r * 0.45) * rx * 0.42; g.fillStyle = day ? (r ? '#fff6f2' : '#f0c8d2') : (r ? '#9fa4c0' : '#777a9c'); g.beginPath(); g.ellipse(x + Math.cos(a) * q, y - ry * 0.2 + Math.sin(a) * q * 0.75, rx * 0.26, ry * 0.3, a, 0, 7); g.fill(); }
  }
}
