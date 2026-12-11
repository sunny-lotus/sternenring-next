// @ts-check
// ひつじの絵（2026-12-11 779-569・コードの絵のつなぎ。依頼_ひつじの絵_美術室.md）。横向き。地面は y=SHEEP_GROUND
export const SHEEP_W = 140, SHEEP_H = 104, SHEEP_GROUND = 99;
/** 足：[つけ根 x, ひづめ x]。奥の2本、手前の2本 @type {Record<string, number[][]>} */
const LEGS = { stand: [[50, 51], [88, 88], [42, 41], [80, 79]], walk1: [[50, 57], [88, 81], [42, 34], [80, 88]], walk2: [[50, 44], [88, 95], [42, 48], [80, 73]] };
/** @param {any} g @param {'stand'|'graze'|'walk1'|'walk2'|'sleep'} pose @param {number} dir 1＝右向き、-1＝左向き @param {boolean} [lamb] 子ひつじ：顔が白っぽく、毛が短い */
export function drawSheep(g, pose, dir, lamb = false) {
  let s = lamb ? 91 : 17; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, X = (/** @type {number} */ x) => (dir > 0 ? x : SHEEP_W - x), INK = '#6b5a4c', FACE = lamb ? '#d8c6ae' : '#5c4c46', DK = lamb ? '#b09c86' : '#43362f', sleep = pose === 'sleep', dy = sleep ? 23 : 0;
  g.lineJoin = g.lineCap = 'round';
  const el = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ q, /** @type {string} */ c, line = 0) => { g.beginPath(); g.ellipse(X(x), y, a, b, q * dir, 0, 7); g.fillStyle = c; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
  const leg = (/** @type {number[]} */ [a, b], /** @type {string} */ c) => { for (const [w, col] of /** @type {[number, string][]} */ ([[7.4, '#3a2e29'], [5.4, c]])) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(X(a), 66); g.quadraticCurveTo(X((a + b) / 2 + 1), 80, X(b), SHEEP_GROUND - 4); g.stroke(); } g.strokeStyle = '#2c2320'; g.lineWidth = 6; g.beginPath(); g.moveTo(X(b), SHEEP_GROUND - 4); g.lineTo(X(b + 1.5), SHEEP_GROUND - 3); g.stroke(); };
  const L = LEGS[pose] || LEGS.stand; if (!sleep) { leg(L[0], DK); leg(L[1], DK); leg(L[2], FACE); leg(L[3], FACE); }
  el(22, 52 + dy, 6, 9, 0.5, '#d9ccb4', 1.2); // しっぽ
  // 毛：ふちのもこもこ → 体 → 中のうず
  const B = /** @type {number[][]} */ ([]); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283, w = 37, h = lamb ? 19 : 23; B.push([62 + Math.cos(a) * w, 50 + dy + Math.sin(a) * h, lamb ? 8 : 9.5 + r() * 2]); }
  for (const [x, y, k] of B) el(x, y, k + 1.1, k + 1.1, 0, INK); for (const [x, y, k] of B) el(x, y, k, k, 0, '#e9dfca'); el(62, 50 + dy, 38, 23, 0, '#eae0cb');
  g.save(); g.beginPath(); for (const [x, y, k] of B) { g.moveTo(X(x) + k, y); g.arc(X(x), y, k, 0, 7); } g.moveTo(X(62) + 38, 50 + dy); g.ellipse(X(62), 50 + dy, 38, 23, 0, 0, 7); g.clip();
  const sh = g.createLinearGradient(0, 24 + dy, 0, 84 + dy); sh.addColorStop(0, 'rgba(255,252,238,.75)'); sh.addColorStop(0.45, 'rgba(236,224,200,.1)'); sh.addColorStop(1, 'rgba(126,104,104,.55)'); g.fillStyle = sh; g.fillRect(0, 0, SHEEP_W, SHEEP_H);
  for (let i = 0; i < (lamb ? 34 : 62); i++) { const a = r() * 6.28, q = Math.sqrt(r()), x = X(62 + Math.cos(a) * 42 * q), y = 50 + dy + Math.sin(a) * 27 * q, k = 2 + r() * 2.8, b = r() * 6.28; g.strokeStyle = r() < 0.6 ? 'rgba(150,130,108,.45)' : 'rgba(255,252,240,.7)'; g.lineWidth = 0.9 + r() * 0.5; g.beginPath(); g.arc(x, y, k, b, b + 3.6); g.stroke(); } g.restore();
  // 頭
  const [hx, hy, ha] = pose === 'graze' ? [113, 82, 1.0] : sleep ? [108, 72, 0.35] : [113, 37, 0.42];
  if (pose === 'graze') { el(103, 63, 12, 15, -0.7, INK); el(103, 63, 11, 14, -0.7, '#e2d7c0'); } else if (!sleep) { el(101, 45, 12, 13, 0, '#e6dcc6'); } // 首の毛
  g.save(); g.translate(X(hx), hy); g.rotate(ha * dir); const x = (/** @type {number} */ v) => v * dir, e2 = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ q, /** @type {string} */ c, l = 0) => { g.beginPath(); g.ellipse(x(a), b, w, h, q * dir, 0, 7); g.fillStyle = c; g.fill(); if (l) { g.strokeStyle = '#3a2e29'; g.lineWidth = l; g.stroke(); } };
  e2(-8, -5, 9, 3.8, -0.35, DK, 1); e2(2, 0, 13.5, 8.2, 0, FACE, 1.3); e2(10, 1.5, 5.4, 5.6, 0, lamb ? '#e6d6c0' : '#6d5b53'); // 耳・顔・鼻先
  g.strokeStyle = '#2c2320'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x(13.6), 0); g.lineTo(x(12.2), 1.4); g.stroke(); g.beginPath(); g.moveTo(x(13.4), 4); g.quadraticCurveTo(x(10), 5.4, x(8), 4.4); g.stroke();
  if (sleep) { g.strokeStyle = lamb ? '#4a3a32' : '#e6dac4'; g.lineWidth = 1.3; g.beginPath(); g.arc(x(2.5), -2, 2.6, 0.3, 2.8); g.stroke(); } else { e2(2.5, -2, 2.5, 2.8, 0, '#f2e8d4'); e2(3, -1.8, 1.6, 2.2, 0, '#1f1816'); e2(3.5, -2.7, 0.6, 0.7, 0, '#fff'); }
  for (const [a, b, k] of [[-9, -8, 5], [-3, -10, 5.2], [-12, -2, 5]]) { e2(a, b, k + 0.8, k + 0.8, 0, INK); } for (const [a, b, k] of [[-9, -8, 5], [-3, -10, 5.2], [-12, -2, 5]]) e2(a, b, k, k, 0, '#ece2ce'); // ひたいの毛
  g.restore();
}
