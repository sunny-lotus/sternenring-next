// @ts-check
// 王道の奥の川の絵（2026-12-12 779-588）：帆の小舟と、水面のきらめき。太いふちのべた塗りの舟と、十字の星のきらめきが、水彩の遠景から記号のように浮いていたので描き直した。美術室の絵が届くまでのつなぎ
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
export const BOAT_W = 288, BOAT_H = 384, BOAT_LINE = 290; // 絵の大きさと、水面の線（上から）。下は水にうつる影
/** 帆の小舟。dir：1＝右へ進む、-1＝左へ進む（反転ではなく、左向きの座標で描く） @param {any} g @param {number} dir */
export function boatArt(g, dir) {
  const r = rnd(41), X = (/** @type {number} */ x) => BOAT_W / 2 + dir * x; g.lineCap = g.lineJoin = 'round';
  /** @type {[number, number][][]} */ const SAILS = [[[-6, 34], [-60, 112], [-92, 182], [-96, 230], [-6, 240]], [[8, 62], [42, 130], [74, 190], [86, 226], [8, 238]]], HULL = /** @type {[number, number][]} */ ([[-112, 252], [-40, 260], [60, 258], [122, 244], [104, 280], [84, 292], [-78, 292], [-100, 282]]);
  const path = (/** @type {[number, number][]} */ p, /** @type {(y: number) => number} */ Y) => { g.beginPath(); g.moveTo(X(p[0][0]), Y(p[0][1])); for (let i = 1; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1]; g.quadraticCurveTo(X(a), Y(b), X((a + c) / 2), Y((b + d) / 2)); } const e = p[p.length - 1]; g.lineTo(X(e[0]), Y(e[1])); g.closePath(); };
  const same = (/** @type {number} */ y) => y, refl = (/** @type {number} */ y) => BOAT_LINE + (BOAT_LINE - y) * 0.3; // 影は上下をちぢめて水面の下に
  g.globalAlpha = 0.34; for (const [p, c] of /** @type {[[number, number][], string][]} */ ([[SAILS[0], '#8a6a62'], [SAILS[1], '#b9b4a4'], [HULL, '#4f4540']])) { path(p, refl); g.fillStyle = c; g.fill(); } g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 13; i++) { g.strokeStyle = `rgba(0,0,0,${0.35 + r() * 0.5})`; g.lineWidth = 1.5 + r() * 3; const y = BOAT_LINE + 8 + i * 6.4, x = -100 + r() * 60; g.beginPath(); g.moveTo(X(x), y); g.quadraticCurveTo(X(x + 60), y + (r() - 0.5) * 8, X(x + 90 + r() * 90), y); g.stroke(); } g.globalCompositeOperation = 'source-over'; // 影をさざ波で横に切る
  g.strokeStyle = '#64564c'; g.lineWidth = 6; g.beginPath(); g.moveTo(X(0), 262); g.lineTo(X(0), 22); g.stroke(); // 帆柱
  const paint = (/** @type {[number, number][]} */ p, /** @type {string} */ lit, /** @type {string} */ mid, /** @type {string} */ dark, /** @type {number} */ n, /** @type {number} */ ang) => { g.save(); path(p, same); g.clip();
    const q = g.createLinearGradient(X(90), 40, X(-90), 260); q.addColorStop(0, lit); q.addColorStop(0.55, mid); q.addColorStop(1, dark); g.fillStyle = q; g.fillRect(0, 0, BOAT_W, BOAT_H);
    for (let i = 0; i < n; i++) { const x = r() * BOAT_W, y = r() * BOAT_LINE, l = 8 + r() * 20, a = ang * dir + (r() - 0.5) * 0.4; g.strokeStyle = r() < 0.5 ? 'rgba(255,244,222,.2)' : 'rgba(70,50,56,.17)'; g.lineWidth = 1.5 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.restore(); path(p, same); g.strokeStyle = 'rgba(86,66,60,.62)'; g.lineWidth = 2.4; g.stroke(); };
  paint(SAILS[0], '#c49a88', '#a87c70', '#80605c', 190, 1.2); paint(SAILS[1], '#f2e9d6', '#dcd0ba', '#b4a898', 150, 1.0);
  g.strokeStyle = 'rgba(84,58,56,.32)'; g.lineWidth = 2; for (const [a, b, c] of [[-38, 88, -8], [-66, 138, -8], [-86, 188, -8]]) { g.beginPath(); g.moveTo(X(a), b); g.quadraticCurveTo(X((a + c) / 2), b + 12, X(c), b + 2); g.stroke(); } // 帆のぬい目
  paint(HULL, '#9c7c64', '#7c6150', '#54443e', 150, 0.04); g.strokeStyle = 'rgba(214,190,160,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-108), 255); g.quadraticCurveTo(X(20), 266, X(116), 248); g.stroke(); // 船べりの明るい線
  g.fillStyle = '#5f5a62'; g.beginPath(); g.ellipse(X(-70), 238, 9, 15, 0, 0, 7); g.fill(); g.fillStyle = '#c3a58e'; g.beginPath(); g.arc(X(-70), 220, 7, 0, 7); g.fill(); // かじをとる人
  g.strokeStyle = 'rgba(246,250,248,.75)'; for (const [x, w, y, t] of [[-118, 120, 293, 3], [20, 108, 294, 3], [-140, 34, 299, 2]]) { g.lineWidth = t; g.beginPath(); g.moveTo(X(x), y); g.quadraticCurveTo(X(x + w / 2), y + 4, X(x + w), y); g.stroke(); } // 水ぎわの白い波
}
/** 水面のきらめき（128×48）：横に細い光の粒が、まん中ほど多くちらばる @param {any} g @param {number} seed */
export function glitterArt(g, seed) {
  const r = rnd(seed); g.fillStyle = '#fff';
  for (let i = 0; i < 15; i++) { const a = r() * 6.28, d = r() ** 0.8, x = 64 + Math.cos(a) * d * 56, y = 24 + Math.sin(a) * d * 19, w = (2.5 + r() * 5) * (1.1 - d * 0.6); g.globalAlpha = (0.5 + r() * 0.5) * (1 - d * 0.5); g.beginPath(); g.ellipse(x, y, w, 1 + r() * 0.9, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
/** 小さな水面（水おけ・井戸）のきらめき（128×48）：画面で30点ほどの幅にしか映らないので、粒を大きく、少なく @param {any} g @param {number} seed */
export function ripplesArt(g, seed) {
  const r = rnd(seed); g.fillStyle = '#fff'; g.filter = 'blur(1px)';
  for (let i = 0; i < 4; i++) { const x = 24 + i * 27 + (r() - 0.5) * 12, y = 12 + ((i * 2 + seed) % 3) * 12, w = 9 + r() * 8; g.globalAlpha = 0.75 + r() * 0.25; g.beginPath(); g.ellipse(x, y, w, 2.8 + r() * 1.2, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.filter = 'none';
}
