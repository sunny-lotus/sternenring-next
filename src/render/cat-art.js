// @ts-check
// 家の暖炉のそばで丸くなって眠るねこ（2026-12-11 779-576）。つなぎの絵（依頼_家の眠るねこの絵_美術室.md）。240×140 のますで描く
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 毛色：0＝灰のしま、1＝白に茶のぶち */
const FUR = [{ a: '#b3aaa2', b: '#8d847d', c: '#6f6660', w: '#e6ded4' }, { a: '#e6dac8', b: '#cdbda6', c: '#a17c5c', w: '#f3ebdf' }];
/** @param {any} g @param {number} W @param {number} H @param {number} n 毛色 @param {boolean} up 目をあける */
export function homeCatArt(g, W, H, n, up) {
  const F = FUR[n % 2], r = rnd(19 + n), ink = 'rgba(74,58,52,.85)'; g.save(); g.scale(W / 240, H / 140); g.lineCap = g.lineJoin = 'round';
  const sh = g.createRadialGradient(124, 126, 10, 124, 126, 112); sh.addColorStop(0, 'rgba(40,28,26,.45)'); sh.addColorStop(1, 'rgba(40,28,26,0)'); g.save(); g.translate(0, 101); g.scale(1, 0.2); g.fillStyle = sh; g.fillRect(0, 0, 240, 200); g.restore(); // 床の影
  const shape = (/** @type {() => void} */ f, /** @type {string} */ c0, /** @type {string} */ c1, /** @type {number[]} */ box, /** @type {(() => void) | null} */ inside = null, fur = 60) => {
    f(); const q = g.createLinearGradient(0, box[1], 0, box[1] + box[3]); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fill(); g.save(); g.clip(); inside?.();
    for (let i = 0; i < fur; i++) { const x = box[0] + r() * box[2], y = box[1] + r() * box[3]; g.strokeStyle = r() < 0.55 ? 'rgba(255,250,240,.3)' : 'rgba(78,62,56,.17)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 2, x + 8, y + 2); g.stroke(); } g.restore();
    f(); g.strokeStyle = ink; g.lineWidth = 1.8; g.stroke(); };
  shape(() => { g.beginPath(); g.moveTo(40, 122); g.bezierCurveTo(34, 70, 78, 34, 134, 34); g.bezierCurveTo(192, 34, 224, 74, 218, 106); g.bezierCurveTo(214, 128, 176, 130, 130, 130); g.bezierCurveTo(90, 130, 52, 131, 40, 122); g.closePath(); }, F.a, F.b, [34, 34, 188, 98], () => { // 丸い背中
    if (n % 2) { g.fillStyle = F.c; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(168, 50, 38, 25, 0.35, 0, 7); g.fill(); g.beginPath(); g.ellipse(104, 38, 18, 13, -0.2, 0, 7); g.fill(); g.globalAlpha = 1; }
    else for (let i = 0; i < 8; i++) { const x = 92 + i * 16; g.strokeStyle = F.c; g.globalAlpha = 0.6; g.lineWidth = 5.5 - i * 0.25; g.beginPath(); g.moveTo(x, 30); g.quadraticCurveTo(x + 13, 50 + i * 2, x + 8, 76 + i * 3); g.stroke(); g.globalAlpha = 1; }
    g.strokeStyle = 'rgba(74,58,52,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(212, 112); g.bezierCurveTo(168, 118, 146, 98, 160, 76); g.stroke(); }, 130); // 後ろ足のまるみ
  shape(() => { g.beginPath(); g.moveTo(216, 98); g.bezierCurveTo(228, 128, 182, 137, 130, 135); g.bezierCurveTo(104, 134, 86, 131, 84, 123); g.bezierCurveTo(84, 114, 104, 116, 130, 118); g.bezierCurveTo(168, 121, 196, 116, 204, 100); g.closePath(); }, F.a, F.b, [84, 96, 136, 40], () => { g.strokeStyle = F.c; g.globalAlpha = 0.55; g.lineWidth = 6; for (const x of n % 2 ? [92, 100] : [98, 118, 138, 158, 178, 198]) { g.beginPath(); g.moveTo(x, 106); g.lineTo(x - 5, 138); g.stroke(); } g.globalAlpha = 1; }, 34); // 体にまいたしっぽ
  for (const [p, q] of /** @type {[number[][], number[][]][]} */ ([[[[36, 78], [33, 47], [60, 63]], [[40, 72], [39, 56], [53, 65]]], [[[76, 62], [102, 47], [101, 79]], [[83, 65], [97, 56], [96, 73]]]])) { shape(() => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.lineTo(p[2][0], p[2][1]); g.closePath(); }, n % 2 && p[0][0] > 50 ? F.c : F.a, F.b, [33, 47, 70, 34], null, 6); g.fillStyle = '#c9a198'; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.lineTo(q[2][0], q[2][1]); g.fill(); g.globalAlpha = 1; } // 耳
  shape(() => { g.beginPath(); g.ellipse(69, 92, 40, 33, 0, 0, 7); }, F.a, F.a, [28, 58, 82, 68], () => { g.fillStyle = F.w; g.beginPath(); g.ellipse(67, 110, 23, 17, 0, 0, 7); g.fill();
    if (n % 2) { g.fillStyle = F.c; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(94, 72, 20, 18, 0.5, 0, 7); g.fill(); g.globalAlpha = 1; } else { g.strokeStyle = F.c; g.globalAlpha = 0.65; g.lineWidth = 4; for (const d of [-11, 0, 11]) { g.beginPath(); g.moveTo(69 + d, 58); g.lineTo(69 + d * 0.7, 73); g.stroke(); } for (const s of [-1, 1]) { g.beginPath(); g.moveTo(69 + s * 40, 90); g.lineTo(69 + s * 29, 92); g.stroke(); } g.globalAlpha = 1; } }, 44); // 顔
  g.strokeStyle = '#4a3a34'; g.lineWidth = 2.4;
  for (const x of [52, 85]) { if (up) { g.fillStyle = '#b9a45c'; g.beginPath(); g.ellipse(x, 93, 7, 6, 0, 0, 7); g.fill(); g.lineWidth = 1.6; g.stroke(); g.fillStyle = '#2e2622'; g.beginPath(); g.ellipse(x, 93, 2.6, 5.2, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 1.8, 90.6, 1.4, 0, 7); g.fill(); } else { g.beginPath(); g.arc(x, 90, 7, 0.35, Math.PI - 0.35); g.stroke(); } }
  g.fillStyle = '#b57f76'; g.beginPath(); g.moveTo(65, 102); g.lineTo(73, 102); g.lineTo(69, 106.5); g.closePath(); g.fill(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(69, 106.5); g.lineTo(69, 110); g.moveTo(62, 111); g.quadraticCurveTo(66, 114, 69, 110); g.quadraticCurveTo(72, 114, 76, 111); g.stroke(); // 鼻と口
  g.strokeStyle = 'rgba(255,252,244,.8)'; g.lineWidth = 1; for (const s of [-1, 1]) for (const d of [-3, 2]) { g.beginPath(); g.moveTo(69 + s * 18, 106 + d * 0.6); g.lineTo(69 + s * 44, 104 + d * 2.4); g.stroke(); }
  g.restore();
}
