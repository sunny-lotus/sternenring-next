// @ts-check
// 森のはしの鹿の絵（2026-12-11 779-551・コードの絵のつなぎ。本物の絵が来たら入れかえる）。横向き。地面は y=GROUND
export const DEER_W = 220, DEER_H = 190, GROUND = 184;
/** 足：[つけ根, ひざ, ひづめ]。うしろ足2本・前足2本（奥の足を先に） @type {Record<string, number[][][]>} */
const LEGS = {
  stand: [[[66, 104], [58, 140], [64, 183]], [[128, 106], [130, 146], [128, 183]], [[58, 106], [48, 142], [53, 184]], [[120, 108], [119, 148], [119, 184]]],
  walk1: [[[66, 104], [70, 140], [82, 180]], [[128, 106], [122, 146], [110, 181]], [[58, 106], [44, 140], [38, 184]], [[120, 108], [132, 142], [140, 184]]],
  walk2: [[[66, 104], [54, 140], [46, 182]], [[128, 106], [138, 142], [144, 182]], [[58, 106], [58, 142], [68, 184]], [[120, 108], [116, 148], [106, 184]]],
  leap: [[[62, 98], [36, 112], [12, 138]], [[132, 96], [160, 104], [184, 92]], [[56, 102], [28, 120], [4, 150]], [[126, 100], [152, 116], [178, 110]]],
};
LEGS.graze = LEGS.stand;
/** @param {CanvasRenderingContext2D} g @param {'stand'|'graze'|'walk1'|'walk2'|'leap'} pose @param {number} dir 1＝右向き、-1＝左向き */
export function drawDeer(g, pose, dir) {
  g.translate(DEER_W / 2, 0); g.scale(dir, 1); g.translate(-100, 0); g.lineJoin = g.lineCap = 'round';
  const INK = '#5b4030', FUR = '#a5826a', DARK = '#80614f', PALE = '#e6dccb', leap = pose === 'leap';
  const leg = (/** @type {number[][]} */ [a, b, c], /** @type {string} */ col, /** @type {number} */ k) => {
    const seg = (/** @type {number} */ o) => { g.beginPath(); g.moveTo(a[0] - 7 * k - o, a[1]); g.quadraticCurveTo(b[0] - 5 - o, b[1] - 12, b[0] - 3.2 - o, b[1]); g.lineTo(c[0] - 2.6 - o, c[1]); g.lineTo(c[0] + 3 + o, c[1]); g.lineTo(b[0] + 3.4 + o, b[1]); g.quadraticCurveTo(b[0] + 6 + o, b[1] - 14, a[0] + 9 * k + o, a[1]); g.closePath(); };
    seg(0); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
    g.strokeStyle = '#3c2a22'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(c[0] - 0.5, c[1] - 3); g.lineTo(c[0] + 1.2, c[1] - 1.5); g.stroke(); // ひづめ
  };
  const L = LEGS[pose]; leg(L[0], DARK, 0.9); leg(L[1], DARK, 0.8);
  // 首と頭の位置
  const H = pose === 'graze' ? [172, 166, 0.95] : leap ? [166, 42, -0.1] : [156, 36, 0.12];
  const coat = g.createLinearGradient(0, 66, 0, 118); coat.addColorStop(0, '#937060'); coat.addColorStop(0.55, FUR); coat.addColorStop(1, PALE);
  // 体（おしり→背中→肩→腹）
  g.beginPath(); g.moveTo(42, 92); g.bezierCurveTo(40, 72, 60, 66, 80, 70); g.bezierCurveTo(100, 74, 112, 68, 128, 70); g.bezierCurveTo(146, 76, 146, 104, 130, 114); g.bezierCurveTo(112, 120, 92, 108, 74, 114); g.bezierCurveTo(54, 120, 42, 110, 42, 92); g.closePath();
  g.fillStyle = coat; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  // しっぽとおしりの白
  g.fillStyle = PALE; g.beginPath(); g.ellipse(45, 94, 6, 12, 0.15, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(44, 82); g.rotate(leap ? -0.9 : 0.35); g.beginPath(); g.ellipse(-4, 6, 4.5, 9, 0, 0, Math.PI * 2); g.fillStyle = leap ? '#fbf4e6' : DARK; g.fill(); g.lineWidth = 1.4; g.stroke(); g.restore();
  // 首
  const neck = g.createLinearGradient(130, 90, H[0], H[1]); neck.addColorStop(0, FUR); neck.addColorStop(1, '#a98870');
  g.beginPath();
  if (pose === 'graze') { g.moveTo(120, 71); g.bezierCurveTo(146, 72, 164, 104, 172, 146); g.lineTo(158, 156); g.bezierCurveTo(150, 130, 140, 116, 126, 113); }
  else { g.moveTo(116, 72); g.bezierCurveTo(132, 66, 140, 54, H[0] - 12, H[1] + 2); g.lineTo(H[0] + 4, H[1] + 12); g.bezierCurveTo(154, 74, 150, 96, 134, 108); }
  g.fillStyle = neck; g.fill(); g.stroke(); g.fillStyle = FUR; g.beginPath(); g.ellipse(125, 92, 13, 18, 0, 0, Math.PI * 2); g.fill(); // 肩で、首と体のさかいをならす
  // 背中の白い点
  g.fillStyle = 'rgba(250,240,220,.75)'; for (const [x, y] of [[58, 82], [70, 78], [84, 82], [98, 80], [112, 82], [64, 92], [78, 92], [92, 91], [106, 92]]) { g.beginPath(); g.ellipse(x, y, 2.3, 1.8, 0, 0, Math.PI * 2); g.fill(); }
  leg(L[2], FUR, 1.25); leg(L[3], FUR, 0.95);
  g.fillStyle = FUR; g.beginPath(); g.ellipse(L[2][0][0] + 1, L[2][0][1] - 7, 13, 12, 0, 0, Math.PI * 2); g.fill(); // 太もも
  // 頭
  g.save(); g.translate(H[0], H[1]); g.rotate(H[2]);
  const ear = (/** @type {number} */ x, /** @type {number} */ r, /** @type {string} */ c) => { g.save(); g.translate(x, -7); g.rotate(r); g.beginPath(); g.moveTo(-4, 2); g.quadraticCurveTo(-7, -12, 0, -20); g.quadraticCurveTo(7, -11, 4, 2); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1.6; g.stroke(); g.fillStyle = PALE; g.beginPath(); g.ellipse(0.4, -8, 2, 6, 0, 0, Math.PI * 2); g.fill(); g.restore(); };
  g.strokeStyle = INK; ear(-3, leap ? -1.7 : 0.25, DARK);
  g.strokeStyle = '#7a6248'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(-1, -9); g.quadraticCurveTo(-9, -24, -1, -36); g.moveTo(-5.5, -21); g.quadraticCurveTo(2, -24, 6, -31); g.stroke(); // つの
  g.beginPath(); g.moveTo(-13, -2); g.bezierCurveTo(-11, -14, 4, -14, 12, -6); g.quadraticCurveTo(24, -1, 28, 4); g.quadraticCurveTo(29, 11, 20, 11); g.quadraticCurveTo(4, 14, -6, 11); g.quadraticCurveTo(-14, 7, -13, -2); g.closePath();
  g.fillStyle = '#ad8c74'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  g.fillStyle = PALE; g.beginPath(); g.ellipse(17, 8, 8, 3, 0.1, 0, Math.PI * 2); g.fill(); g.fillStyle = '#33241f'; g.beginPath(); g.ellipse(26.5, 4.5, 3, 2.6, 0.3, 0, Math.PI * 2); g.fill(); // 口もと・鼻
  g.beginPath(); g.ellipse(4.5, -2, 2.6, 3.2, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(5.4, -3.2, 0.9, 0, Math.PI * 2); g.fill(); // 目
  g.strokeStyle = INK; ear(-9, leap ? -1.9 : -0.75, '#a5826a');
  g.restore();
}
