// @ts-check
// 古い石の柱のあと（2026-12-11 779-560）：森の石柱の絵（stone_pillar.webp、384×1024。柱は x 38〜345・y 13〜1011）を切って、折れた柱と倒れた柱にする
const X0 = 30, X1 = 354, Y0 = 8, Y1 = 1014; // 絵の中の柱の四角
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** こけ：小さな緑の丸を、ふちにそって重ねる @param {any} g @param {() => number} r @param {number} x @param {number} y @param {number} w @param {number} h @param {number} n */
function moss(g, r, x, y, w, h, n) {
  for (let i = 0; i < n; i++) { g.fillStyle = ['rgba(98,112,62,.75)', 'rgba(122,134,74,.7)', 'rgba(78,94,56,.75)'][i % 3]; g.beginPath(); g.ellipse(x + r() * w, y + r() * r() * h, 2 + r() * w * 0.05, 1.5 + r() * w * 0.028, r() * 3, 0, 7); g.fill(); }
}
/** 立っている柱。高さが足りない分は、上が折れた形に。板の高さ÷幅が、もとの柱より低ければ折れている @param {any} g @param {number} W @param {number} H @param {number} seed @param {any} im */
export function ruinPillar(g, W, H, seed, im) {
  const r = rnd(seed * 7919 + 3), full = W * (Y1 - Y0) / (X1 - X0), broken = H < full * 0.97; if (!im) { g.fillStyle = '#85838a'; g.fillRect(W * 0.1, 0, W * 0.8, H); return; }
  if (!broken) { g.drawImage(im, X0, Y0, X1 - X0, Y1 - Y0, (W - H * W / full) / 2, 0, H * W / full, H); g.globalCompositeOperation = 'source-atop'; moss(g, r, 0, H * 0.88, W, H * 0.12, 26); moss(g, r, 0, 0, W, H * 0.05, 16); return; }
  const tilt = (r() - 0.5) * 0.5, pts = /** @type {number[][]} */ ([]); for (let i = 0; i <= 7; i++) pts.push([i / 7 * W, W * (0.2 + tilt * (i / 7 - 0.5) + (r() - 0.5) * 0.2)]);
  g.save(); g.beginPath(); g.moveTo(0, H); for (const [x, y] of pts) g.lineTo(x, Math.max(1, y)); g.lineTo(W, H); g.closePath(); g.clip();
  g.drawImage(im, X0, Y0, X1 - X0, Y1 - Y0, 0, H - full, W, full); g.restore();
  g.globalCompositeOperation = 'source-atop'; // 折れた口：うすい色の割れ目と、その下の影
  g.lineJoin = 'round'; for (const [dy, w, c] of /** @type {[number,number,string][]} */ ([[0.075, 0.07, 'rgba(60,56,66,.4)'], [0.025, 0.07, 'rgba(206,202,200,.85)']])) { g.strokeStyle = c; g.lineWidth = W * w; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y + W * dy)); g.stroke(); }
  moss(g, r, W * 0.1, W * 0.14, W * 0.8, W * 0.3, 18); moss(g, r, 0, H - W * 0.3, W, W * 0.3, 26);
}
/** 倒れた柱：もとの柱を横に寝かせ、とちゅうで2つに割る @param {any} g @param {number} W @param {number} H @param {number} seed @param {any} im */
export function ruinFallen(g, W, H, seed, im) {
  const r = rnd(seed * 104729 + 11); if (!im) { g.fillStyle = '#85838a'; g.fillRect(0, H * 0.2, W, H * 0.8); return; }
  const T = H * 0.86, k = T / (X1 - X0), part = (/** @type {number} */ x, /** @type {number} */ len, /** @type {number} */ sy, /** @type {number} */ a, down = 0) => { // 左はしが x、長さ len、絵の sy から切り取る
    g.save(); g.translate(x, H * 0.995 + down); g.rotate(a); g.beginPath(); g.moveTo(0, 0); const z = T * 0.1; for (let i = 0; i <= 5; i++) g.lineTo(z * r(), -T * i / 5); for (let i = 5; i >= 0; i--) g.lineTo(len - z * r(), -T * i / 5); g.closePath(); g.clip();
    g.rotate(-Math.PI / 2); g.drawImage(im, X0, sy, X1 - X0, len / k, 0, 0, T, len); g.restore(); };
  part(0, W * 0.6, Y0, 0.07); part(W * 0.66, W * 0.33, 470, 0.02, T * 0.16); // 頭の石は胴より太いので、胴の先が地面につくまで少しかたむける。胴だけの石は、その分下げる
  g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(0, H * 0.1, 0, H); sh.addColorStop(0, 'rgba(255,252,240,.22)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(34,30,44,.5)'); g.fillStyle = sh; g.fillRect(0, 0, W, H); // 上から光、下は影
  moss(g, r, 0, H * 0.12, W, H * 0.22, 46); moss(g, r, 0, H * 0.84, W, H * 0.16, 40);
}
