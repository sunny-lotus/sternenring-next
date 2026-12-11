// @ts-check
// わらのみつばちの巣（2026-12-11 779-564）：木の台に、わらを巻いた丸い巣が3つ。美術室の絵が届くまでのつなぎ（依頼_みつばちの巣の絵_美術室.md）。240×120 のますで描く
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const SKEPS = [[44, 33, 56], [120, 37, 66], [198, 32, 53]]; // まん中の x・半分の幅・高さ。底は y 84
/** 巣の口（板の左上から見た割合） */
export const HIVE_MOUTH = SKEPS.map(([x]) => [x / 240, 75 / 120]);
/** @param {any} g @param {number} W @param {number} H */
export function hiveArt(g, W, H) {
  const r = rnd(77), ink = 'rgba(70,52,38,.7)'; g.save(); g.scale(W / 240, H / 120); g.lineCap = g.lineJoin = 'round';
  const plank = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c, along = true) => { g.save(); g.beginPath(); g.roundRect(x, y, w, h, 1.4); g.fillStyle = c; g.fill(); g.clip();
    for (let i = 0; i < (w * h) / 9; i++) { const a = x + r() * w, b = y + r() * h, l = 5 + r() * 16; g.strokeStyle = r() < 0.5 ? 'rgba(74,56,44,.32)' : 'rgba(196,174,144,.34)'; g.lineWidth = 0.5 + r() * 0.8; g.beginPath(); g.moveTo(a, b); g.lineTo(a + (along ? l : r()), b + (along ? r() : l)); g.stroke(); }
    g.restore(); g.beginPath(); g.roundRect(x, y, w, h, 1.4); g.strokeStyle = ink; g.lineWidth = 0.9; g.stroke(); };
  for (const x of [20, 112, 206]) plank(x, 90, 13, 29, '#7c6a58', false); plank(26, 101, 188, 6, '#75634f'); // 脚と横木
  g.fillStyle = 'rgba(40,32,40,.35)'; g.fillRect(18, 93, 204, 5);
  for (const [cx, hw, ht] of SKEPS) {
    const base = 84, wide = (/** @type {number} */ t) => hw * Math.pow(1 - Math.pow(t, 2.5), 0.5), dome = () => { g.beginPath(); g.moveTo(cx - hw, base); for (let i = 0; i <= 24; i++) { const t = i / 24; g.lineTo(cx - wide(t), base - ht * t); } for (let i = 24; i >= 0; i--) { const t = i / 24; g.lineTo(cx + wide(t), base - ht * t); } g.closePath(); };
    g.save(); dome(); g.fillStyle = '#c8b07e'; g.fill(); g.clip(); const n = Math.round(ht / 6.6);
    for (let k = 0; k < n; k++) { // わらの輪を、下から1段ずつ
      const y1 = base - ht * k / n, th = ht / n, w = wide(k / n) + 2, dip = 2.6 * (1 - k / n); g.fillStyle = k % 2 ? 'rgba(214,192,146,.5)' : 'rgba(176,148,98,.3)'; g.fillRect(cx - w, y1 - th, w * 2, th);
      for (let i = 0; i < w * 2.2; i++) { const x = cx - w + r() * w * 2, u = (x - cx) / w, y = y1 - r() * th + dip * (1 - u * u); g.strokeStyle = ['rgba(128,98,56,.45)', 'rgba(238,222,180,.5)', 'rgba(160,128,80,.45)'][(r() * 3) | 0]; g.lineWidth = 0.5 + r() * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 + r() * 3, y - u * 0.7); g.stroke(); }
      g.strokeStyle = 'rgba(92,68,42,.62)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - w, y1 - th); g.quadraticCurveTo(cx, y1 - th + dip * 2, cx + w, y1 - th); g.stroke();
      g.strokeStyle = 'rgba(112,82,52,.5)'; g.lineWidth = 0.7; for (let x = cx - w + 3 + (k % 2) * 3; x < cx + w; x += 6.4) { g.beginPath(); g.moveTo(x, y1 + dip * 0.6); g.lineTo(x + 1.6, y1 - th + dip); g.stroke(); } // しばった糸
    }
    const sh = g.createLinearGradient(cx - hw, 0, cx + hw, 0); sh.addColorStop(0, 'rgba(255,246,216,.26)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(62,44,52,.42)'); g.fillStyle = sh; g.fillRect(cx - hw, base - ht - 2, hw * 2, ht + 4); g.restore();
    dome(); g.strokeStyle = ink; g.lineWidth = 1.1; g.stroke();
    g.beginPath(); g.moveTo(cx - 6.5, base); g.lineTo(cx - 6.5, base - 7); g.quadraticCurveTo(cx - 6, base - 13, cx, base - 13); g.quadraticCurveTo(cx + 6, base - 13, cx + 6.5, base - 7); g.lineTo(cx + 6.5, base); g.closePath(); g.fillStyle = '#33261f'; g.fill(); g.strokeStyle = '#9a7c4e'; g.lineWidth = 1.8; g.stroke(); // 口
    g.strokeStyle = '#a88c58'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(cx, base - ht - 1.5, 3.4, 3, 0, 0, 7); g.stroke(); // てっぺんの輪
  }
  plank(6, 84, 228, 9, '#93806a'); g.restore();
}
