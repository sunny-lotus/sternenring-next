// @ts-check
// 小さな生きものの絵（2026-12-12 779-582）：とんぼ・てんとう虫・キツツキ。べた塗りの濃い色と太いふちで水彩の背景から浮いていたので、くすんだ色・細いふち・短い筆の線で描き直した。つなぎの絵
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 草原のとんぼ（横向き、256×128）。dir：1＝右向き、-1＝左向き（反転ではなく、左向きの座標で描く） @param {any} g @param {number} dir */
export function dragonArt(g, dir) {
  const X = (/** @type {number} */ x) => dir > 0 ? x : 256 - x; g.lineCap = g.lineJoin = 'round';
  for (const [tx, ty, w, c] of /** @type {[number, number, number, string][]} */ ([[88, 14, 15, 'rgba(206,214,212,.62)'], [128, 6, 14, 'rgba(206,214,212,.62)'], [70, 30, 15, 'rgba(232,236,230,.78)'], [112, 20, 15, 'rgba(232,236,230,.78)']])) { // 羽：胸から、うしろ上へのびる細長い4枚。むこうの2枚は少し暗い
    const bx = 178, by = 66, mx = (bx + tx) / 2, my = (by + ty) / 2, dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy), nx = -dy / L * w, ny = dx / L * w;
    g.beginPath(); g.moveTo(X(bx), by); g.quadraticCurveTo(X(mx + nx * 0.5 + dx * 0.2), my + ny * 0.5 + dy * 0.2, X(tx), ty); g.quadraticCurveTo(X(mx - nx + dx * 0.25), my - ny + dy * 0.25, X(bx), by); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(92,98,98,.75)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(110,116,114,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(bx), by); g.lineTo(X(tx), ty); g.stroke(); // すじ
    g.strokeStyle = 'rgba(84,78,74,.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(tx + 9), ty + 3); g.lineTo(X(tx + 15), ty + 5.5); g.stroke(); // 羽の先の点
  }
  for (const [c, w] of /** @type {[string, number][]} */ ([['#4b5254', 10], ['#86989a', 6.5]])) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(X(34), 79); g.quadraticCurveTo(X(104), 69, X(168), 72); g.stroke(); } // 細長いおなか
  g.strokeStyle = 'rgba(62,68,70,.8)'; g.lineWidth = 2.2; for (const [x, y] of [[50, 76.5], [72, 74], [94, 72], [116, 71], [138, 70.8]]) { g.beginPath(); g.moveTo(X(x), y - 3); g.lineTo(X(x), y + 3); g.stroke(); } // ふし
  g.fillStyle = '#6d7a76'; g.strokeStyle = '#464c4c'; g.lineWidth = 2; g.beginPath(); g.ellipse(X(184), 71, 20, 11, 0, 0, 7); g.fill(); g.stroke(); // むね
  g.strokeStyle = 'rgba(206,208,186,.7)'; g.lineWidth = 2.4; for (const x of [176, 188]) { g.beginPath(); g.moveTo(X(x), 63); g.lineTo(X(x - 4), 78); g.stroke(); }
  g.strokeStyle = '#4a4a48'; g.lineWidth = 2; for (const x of [180, 190, 198]) { g.beginPath(); g.moveTo(X(x), 80); g.lineTo(X(x + 5), 88); g.lineTo(X(x + 2), 94); g.stroke(); } // 足
  g.fillStyle = '#7c8c80'; g.strokeStyle = '#464c4c'; g.beginPath(); g.arc(X(210), 69, 10, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(240,242,226,.8)'; g.beginPath(); g.arc(X(212), 65, 3, 0, 7); g.fill(); // 大きな目
}
/** てんとう虫（上から、右向き、96×96） @param {any} g */
export function ladyArt(g) {
  g.save(); g.translate(48, 48); g.lineCap = 'round'; const ink = '#453431';
  g.strokeStyle = ink; g.lineWidth = 3; for (const s of [-1, 1]) for (const [x, e] of [[14, 22], [0, -2], [-12, -20]]) { g.beginPath(); g.moveTo(x, s * 18); g.lineTo(e, s * 32); g.stroke(); } // 足
  g.fillStyle = ink; g.beginPath(); g.ellipse(26, 0, 12, 13, 0, 0, 7); g.fill(); g.fillStyle = '#ded2c2'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(27, s * 8, 4, 2.6, s * 0.4, 0, 7); g.fill(); } // 頭と白いもよう
  const q = g.createRadialGradient(2, -10, 3, -4, 0, 32); q.addColorStop(0, '#c98468'); q.addColorStop(0.55, '#a8584a'); q.addColorStop(1, '#74403c'); g.fillStyle = q; g.strokeStyle = ink; g.lineWidth = 2.6; g.beginPath(); g.ellipse(-4, 0, 29, 25, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-33, 0); g.lineTo(20, 0); g.stroke(); // 赤茶の背
  g.fillStyle = ink; for (const s of [-1, 1]) for (const [x, y, r] of [[10, 10, 5], [-7, 14, 5], [-21, 8, 4]]) { g.beginPath(); g.arc(x, s * y, r, 0, 7); g.fill(); }
  g.restore();
}
/** 幹にとまるキツツキ（横向き、左がくちばし、120×168） @param {any} g */
export function peckerArt(g) {
  const r = rnd(19), D = ['#1b1818', '#262120', '#332d2b', '#4a423e'] /* 中くらいの灰色では幹にとけた */, P = ['#c3b7a6', '#d4c9b8', '#ded5c6']; g.lineCap = g.lineJoin = 'round';
  const hair = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ l, /** @type {string[]} */ C, w = 1.5) => { g.strokeStyle = C[(r() * C.length) | 0]; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const blob = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ rot, /** @type {string} */ base, /** @type {string[]} */ C, /** @type {number} */ n, /** @type {number} */ dir) => { g.save(); g.beginPath(); g.ellipse(cx, cy, a, b, rot, 0, 7); g.fillStyle = base; g.fill(); g.clip(); for (let i = 0; i < n; i++) { const t = r() * 7, k = Math.sqrt(r()); hair(cx + Math.cos(t) * a * k, cy + Math.sin(t) * b * k - 4, dir + (r() - 0.5) * 0.5, 5 + r() * 5, C); } g.restore(); };
  for (const [x, y] of [[58, 112], [80, 112]]) { g.strokeStyle = '#5c5148'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 22, y + 4); g.stroke(); } // 幹をつかむ足
  g.fillStyle = '#262120'; g.beginPath(); g.moveTo(60, 118); g.lineTo(88, 164); g.lineTo(72, 160); g.lineTo(50, 124); g.fill(); for (let i = 0; i < 16; i++) hair(58 + r() * 14, 122 + r() * 20, 1.05, 14, D); // ささえの尾
  blob(64, 84, 25, 42, -0.14, '#262120', D, 210, 1.35); blob(50, 88, 13, 33, -0.1, '#cbbfae', P, 110, 1.5); // 黒っぽい背、白い胸
  for (let k = 0; k < 5; k++) for (let i = 0; i < 4; i++) hair(66 + i * 4 + (r() - 0.5) * 2, 66 + k * 10 + i, 0.2, 3.4, P, 2.6); // 羽の白いまだら
  blob(54, 106, 10, 9, 0, '#a7776a', ['#9a6a5e', '#b5877a'], 34, 1.5); // おなかの赤み
  blob(57, 37, 20, 20, 0, '#262120', D, 90, 0.9); blob(52, 43, 13, 8, 0.1, '#cfc4b3', P, 40, 0.3); // 頭とほほ
  g.save(); g.beginPath(); g.ellipse(64, 24, 15, 9, 0.35, 0, 7); g.fillStyle = '#9a5248'; g.fill(); g.clip(); for (let i = 0; i < 44; i++) hair(48 + r() * 30, 14 + r() * 18, 0.5, 7, ['#8a463f', '#a96053', '#b5705f']); g.restore(); // くすんだ赤い帽子
  g.fillStyle = '#6b6158'; g.beginPath(); g.moveTo(40, 33); g.lineTo(9, 40); g.lineTo(40, 43); g.closePath(); g.fill(); g.strokeStyle = '#403a37'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(40, 38.5); g.lineTo(11, 40); g.stroke(); // くちばし
  g.fillStyle = '#231e1d'; g.beginPath(); g.arc(47, 34, 3.4, 0, 7); g.fill(); g.fillStyle = '#e8e0d4'; g.beginPath(); g.arc(46, 33, 1.1, 0, 7); g.fill();
}
/** べた塗りの小さな生きものを、4倍の細かさで描き、水彩の景色になじむように仕上げる（779-584）：色をくすませる → 毛のような短い筆の線 → 上は明るく下は暗く → もとの形で切りぬく → うしろに、こげ茶の細いふち @param {number} w @param {number} h @param {(g:any)=>void} draw */
export function softCritter(w, h, draw) {
  const mk = () => { const c = document.createElement('canvas'); c.width = w * 4; c.height = h * 4; return c; }, W = w * 4, H = h * 4, r = rnd(w * 31 + h), c = mk(), g = /** @type {any} */ (c.getContext('2d'));
  g.save(); g.scale(4, 4); draw(g); g.restore(); const mask = mk(); /** @type {any} */ (mask.getContext('2d')).drawImage(c, 0, 0);
  g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.42; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1; g.lineCap = 'round';
  for (let i = 0; i < W * H / 60; i++) { const x = r() * W, y = r() * H, a = 0.35 + (r() - 0.5) * 1.1, l = 5 + r() * 7; g.strokeStyle = r() < 0.5 ? 'rgba(255,240,214,.2)' : 'rgba(58,40,38,.2)'; g.lineWidth = 1 + r() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const sh = g.createLinearGradient(0, H * 0.1, 0, H); sh.addColorStop(0, 'rgba(255,246,226,.16)'); sh.addColorStop(0.45, 'rgba(90,70,70,0)'); sh.addColorStop(1, 'rgba(58,42,50,.42)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
  const m = /** @type {any} */ (mask.getContext('2d')); m.globalCompositeOperation = 'source-in'; m.fillStyle = '#4a3934'; m.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-over'; for (let k = 0; k < 8; k++) g.drawImage(mask, Math.cos(k * Math.PI / 4) * 2, Math.sin(k * Math.PI / 4) * 2);
  return c;
}
/** 蝶の羽の仕上げ（779-593。128×128 の絵の、もとの羽の上に重ねる）：付け根のかげ・羽のすじ・粉のようなむら。前は白いままで、画面では模様のない白い形に見えた。中心が原点・2倍の座標 @param {any} g */
export function wingWash(g) {
  const r = rnd(29); g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const q = g.createRadialGradient(s * 2, -2, 1, s * 4, -3, 25); q.addColorStop(0, 'rgba(120,98,92,.36)'); q.addColorStop(0.45, 'rgba(170,150,138,.08)'); q.addColorStop(1, 'rgba(150,132,122,0)'); g.fillStyle = q; g.fillRect(s > 0 ? 0 : -32, -33, 32, 66); // 体に近いほど暗い
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,252,240,.16)' : 'rgba(140,118,110,.06)'; g.beginPath(); g.ellipse(s * (3 + r() * 26), -28 + r() * 54, 1 + r() * 3, 0.7 + r() * 1.6, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(112,94,88,.26)'; g.lineWidth = 0.8; for (const [x, y, u, v] of [[12, -18, 21, -26], [14, -13, 28, -19], [14, -8, 28, -10], [12, 2, 23, 8], [11, 7, 19, 18], [7, 10, 11, 25]]) { g.beginPath(); g.moveTo(s * 2, y < 0 ? -5 : 2); g.quadraticCurveTo(s * x, y, s * u, v); g.stroke(); } // すじ
  }
  g.restore();
}
