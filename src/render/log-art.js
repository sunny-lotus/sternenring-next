// @ts-check
// 森の苔むした倒木と切り株（2026-12-11 779-581）。つなぎの絵（依頼_森の倒木と切り株の絵_美術室.md）。横 200 のますで描く
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 小鳥のとまる所（板の左上から見た割合） */
export const LOG_PERCH = [[0.3, 0.3], [0.62, 0.33]], STUMP_PERCH = [[0.56, 0.31]];
const INK = 'rgba(58,44,40,.8)', MOSS = ['#66725a', '#788468', '#8c977a', '#a3ab90', '#545f4c'];
/** @param {any} g @param {number} W @param {number} H @param {boolean} stump */
export function logArt(g, W, H, stump) {
  const r = rnd(stump ? 23 : 37), K = W / 200, T = H / K, base = T - 7; g.save(); g.scale(K, K); g.lineCap = g.lineJoin = 'round';
  const line = (/** @type {string} */ c, /** @type {number} */ w, /** @type {number[]} */ p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
  const tuft = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) => { for (let i = 0; i < 5; i++) line(MOSS[(r() * 5) | 0], 1.3, [x + (r() - 0.5) * 4, y, x + (i - 2) * s * 0.3, y - s * 0.7, x + (i - 2) * s * 0.75, y - s * (0.55 + r() * 0.4)]); };
  const fern = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ l, /** @type {number} */ lean) => { line('#5c684f', 1.6, [x, y, x, y - l * 0.6, x + lean, y - l]); for (let k = 1; k <= 13; k++) { const t = k / 13, px = x + lean * t * t, py = y - l * t, s = (1 - t) * l * 0.24 + 1.4; for (const d of [-1, 1]) line(k % 3 ? '#6c7a64' : '#8b9780', 1.7, [px, py, px + d * s * 0.6, py - s * 0.55, px + d * s * 1.15, py - s * 0.5]); } };
  const cap = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) => { const q = g.createLinearGradient(0, y - s * 0.5, 0, y + s * 0.3); q.addColorStop(0, '#d8b48c'); q.addColorStop(1, '#94694c'); g.fillStyle = q; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, s, s * 0.5, 0, Math.PI, 0); g.quadraticCurveTo(x, y + s * 0.35, x - s, y); g.fill(); g.stroke(); line('rgba(250,232,204,.8)', 1.1, [x - s * 0.8, y - s * 0.02, x, y + s * 0.22, x + s * 0.8, y - s * 0.02]); }; // 幹にはえる、たなのようなきのこ
  const rings = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {boolean} */ hollow) => { const q = g.createRadialGradient(x, y, 1, x, y, Math.max(a, b)); q.addColorStop(0, '#b69a78'); q.addColorStop(0.75, '#cbb18c'); q.addColorStop(1, '#8d7158'); g.fillStyle = q; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); g.stroke();
    for (let k = 1; k < 6; k++) { g.strokeStyle = 'rgba(96,70,50,.45)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x + (r() - 0.5), y + (r() - 0.5), a * k / 6, b * k / 6, 0, r() * 2, 5 + r() * 2); g.stroke(); }
    if (hollow) { const h = g.createRadialGradient(x - a * 0.15, y, 1, x, y, b * 0.74); h.addColorStop(0, '#1d1614'); h.addColorStop(1, '#4a382e'); g.fillStyle = h; g.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20 * Math.PI * 2, n = 0.68 + r() * 0.09; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * a * n, y + Math.sin(t) * b * n); } g.closePath(); g.fill(); } };
  const bark = (/** @type {() => void} */ path, /** @type {number[]} */ box, /** @type {boolean} */ up) => { path(); const q = g.createLinearGradient(0, box[1], 0, box[1] + box[3]); q.addColorStop(0, '#b3a394'); q.addColorStop(0.45, '#8d7d70'); q.addColorStop(1, '#4e4340'); g.fillStyle = q; g.fill(); g.save(); g.clip();
    for (let i = 0; i < 420; i++) { const x = box[0] + r() * box[2], y = box[1] + r() * box[3], l = 5 + r() * 14, c = r() < 0.42 ? 'rgba(196,172,148,.3)' : 'rgba(46,34,32,.34)'; if (up) line(c, 0.7 + r() * 1.2, [x, y, x + (r() - 0.5) * 5, y + l / 2, x + (r() - 0.5) * 3, y + l]); else line(c, 0.7 + r() * 1.2, [x, y, x + l / 2, y + (r() - 0.5) * 4, x + l, y + (r() - 0.5) * 2]); } g.restore(); path(); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); };
  const sh = g.createRadialGradient(100, 0, 8, 100, 0, 98); sh.addColorStop(0, 'rgba(30,22,24,.5)'); sh.addColorStop(1, 'rgba(30,22,24,0)'); g.save(); g.translate(0, base); g.scale(1, 0.07); g.fillStyle = sh; g.fillRect(0, -100, 200, 200); g.restore(); // 地面の影
  if (stump) {
    const ty = T * 0.34, path = () => { g.beginPath(); g.moveTo(50, ty); g.bezierCurveTo(52, base - 34, 44, base - 12, 16, base); g.quadraticCurveTo(44, base + 3, 62, base - 5); g.quadraticCurveTo(84, base + 6, 104, base - 1); g.quadraticCurveTo(128, base + 6, 142, base - 5); g.quadraticCurveTo(164, base + 3, 186, base - 1); g.bezierCurveTo(158, base - 12, 149, base - 34, 151, ty); g.closePath(); };
    fern(30, base, 46, -14); fern(176, base, 40, 12); bark(path, [14, ty, 174, base - ty + 6], true); rings(100.5, ty, 50.5, 14, false);
    g.save(); path(); g.clip(); for (let i = 0; i < 620; i++) { const x = 46 + Math.pow(r(), 1.5) * 92, y = ty + 11 + Math.pow(r(), 1.9) * (base - ty) * 0.8; g.fillStyle = MOSS[(r() * 5) | 0]; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(x, y, 1.6 + r() * 2.2, 1.2 + r() * 1.6, 0, 0, 7); g.fill(); } g.restore(); g.globalAlpha = 1; // 片がわの苔
    for (let i = 0; i < 12; i++) tuft(48 + r() * 44, ty + 9 + Math.sin(i) * 3, 6); for (const [x, y, s] of [[132, ty + 30, 11], [143, ty + 43, 9], [126, ty + 48, 8]]) cap(x, y, s);
    for (const x of [20, 62, 112, 178]) for (let i = 0; i < 3; i++) tuft(x + (r() - 0.5) * 10, base + 3, 7 + r() * 5);
  } else {
    const t0 = T * 0.34, t1 = T * 0.38, ex = 176, ry = (base - t1) / 2, cy = t1 + ry, path = () => { g.beginPath(); g.moveTo(20, t0 + 4); g.quadraticCurveTo(96, t0 - 5, ex, t1); g.lineTo(ex, base); g.quadraticCurveTo(96, base + 5, 22, base); for (const [x, u] of [[9, 0.84], [17, 0.7], [5, 0.56], [15, 0.4], [8, 0.22]]) g.lineTo(x, t0 + (base - t0) * u); g.closePath(); }; // 左のはしは折れてぎざぎざ、右のはしは中が空っぽ
    fern(48, base - 8, 50, -12); fern(64, base - 8, 44, 10); bark(path, [4, t0 - 5, ex, base - t0 + 10], false);
    g.save(); path(); g.clip(); for (const [x, u, a] of [[52, 0.62, 7], [112, 0.56, 8]]) for (let k = 4; k > 0; k--) { g.strokeStyle = k % 2 ? 'rgba(52,40,38,.6)' : 'rgba(206,188,168,.45)'; g.lineWidth = 1.1; g.beginPath(); g.ellipse(x, t0 + (base - t0) * u, a * k / 3, a * k / 5.4, 0, 0, 7); g.stroke(); } // 節
    const rd = g.createLinearGradient(0, t0, 0, base); rd.addColorStop(0, 'rgba(255,246,228,.12)'); rd.addColorStop(0.36, 'rgba(255,246,228,.26)'); rd.addColorStop(0.58, 'rgba(60,46,50,0)'); rd.addColorStop(1, 'rgba(38,28,36,.72)'); g.fillStyle = rd; g.fillRect(0, t0 - 6, 200, base - t0 + 14); g.restore(); // まるみ
    rings(ex, cy, ry * 0.5, ry, true);
    line('#3e312c', 8.5, [118, t0 + 5, 122, t0 - 9, 133, t0 - 15]); line('#8a725f', 5.8, [118, t0 + 5, 122, t0 - 9, 133, t0 - 15]); // 折れた枝
    for (let i = 0; i < 1050; i++) { const x = 18 + r() * 154, deep = (0.2 + 0.17 * Math.sin(x * 0.085) + 0.1 * Math.sin(x * 0.23)) * (base - t0), y = t0 - 1 + Math.abs(x - 98) * 0.03 + Math.pow(r(), 1.5) * deep; g.fillStyle = MOSS[(r() * 5) | 0]; g.globalAlpha = 0.82; g.beginPath(); g.ellipse(x, y, 1.6 + r() * 2.4, 1.1 + r() * 1.5, 0, 0, 7); g.fill(); } g.globalAlpha = 1; // 背中の苔
    for (let i = 0; i < 34; i++) { const x = 20 + r() * 150; tuft(x, t0 + 1 + Math.abs(x - 98) * 0.03, 5); } for (const [x, u, s] of [[78, 0.5, 9], [90, 0.62, 11], [72, 0.72, 7], [148, 0.6, 8]]) cap(x, t0 + (base - t0) * u, s);
    for (const x of [14, 60, 66, 138, 182]) for (let i = 0; i < 3; i++) tuft(x + (r() - 0.5) * 9, base + 4, 7 + r() * 5); fern(148, base + 4, 24, 8); // 根もとの草はところどころ
  }
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(126,120,122,.2)'; g.fillRect(0, 0, 200, T); g.globalCompositeOperation = 'source-over'; // まわりの木の、くすんだ水彩の色に寄せる
  g.restore();
}
