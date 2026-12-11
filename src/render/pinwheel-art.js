// @ts-check
// 花壇のかざぐるまの絵（2026-12-12 779-591）：太い線と平らな色で水彩の町から浮いていたので、紙のむら・折り目・影を入れて描き直した。美術室の絵が届くまでのつなぎ
const rnd = (/** @type {number} */ s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
/** 羽根4枚（256×256、中心が軸） @param {any} g @param {[string, string]} c となりどうしの2色 @param {number} seed */
export function pinwheelArt(g, [c0, c1], seed) {
  const r = rnd(seed); g.translate(128, 128); g.lineJoin = g.lineCap = 'round';
  for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); const front = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(-2, -114); g.quadraticCurveTo(48, -110, 82, -80); g.quadraticCurveTo(50, -34, 0, 0); g.closePath(); };
    g.save(); front(); g.clip(); g.fillStyle = i % 2 ? c1 : c0; g.fillRect(-128, -128, 256, 256);
    for (let k = 0; k < 9; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,248,232,.13)' : 'rgba(86,62,66,.09)'; g.beginPath(); g.ellipse(r() * 80, -r() * 110, 10 + r() * 22, 7 + r() * 14, r() * 3, 0, 7); g.fill(); } // 絵の具のむら
    const s = g.createLinearGradient(0, -60, 70, -50); s.addColorStop(0, 'rgba(66,46,54,.34)'); s.addColorStop(0.3, 'rgba(66,46,54,.06)'); s.addColorStop(1, 'rgba(255,246,226,.16)'); g.fillStyle = s; g.fillRect(-128, -128, 256, 256); // 折り山のかげ
    if (i % 2 === 0) { g.strokeStyle = 'rgba(255,246,228,.42)'; g.lineWidth = 5; for (const d of [44, 70, 96]) { g.beginPath(); g.arc(0, 0, d, -1.6, -0.6); g.stroke(); } } // 色紙のしま
    g.restore();
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(54, -30, 82, -80); g.quadraticCurveTo(26, -62, 0, 0); g.fillStyle = 'rgba(78,56,60,.3)'; g.fill(); // 折り返しの内がわ
    front(); g.strokeStyle = 'rgba(92,70,62,.6)'; g.lineWidth = 2.6; g.stroke(); g.restore(); }
  const q = g.createRadialGradient(-3, -4, 1, 0, 0, 11); q.addColorStop(0, '#e8d3a0'); q.addColorStop(1, '#94743e'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.strokeStyle = 'rgba(80,58,44,.7)'; g.lineWidth = 2; g.stroke(); // とめ玉
}
