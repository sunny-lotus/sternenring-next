// @ts-check
// 作品のシンボル（2026-12-01 サニー「この星のマークをシンボルにしていこう」「これ表紙のやつね」「その周りに円があるやつも」・orders/AUTHOR-SYMBOL-COVER-20261201）：
// 表紙の金の四芒星（星単体）と、それを細い二重の輪と小さな星12で囲んだ形（円付き）。形は表紙の実装（src/render/three-stage.js coverTitle）の比率をそのまま SVG にした：
//   星＝4つの角、内側の半径は外側の 0.32 倍。輪＝半径 R と 0.86R の二重、小さな星は 0.93R の所に 12（3つおきに大きい）、中央の星は 0.38R。
// 意匠の意味（国・組織の紋章、星や輪の数の物語上の意味）は決めていない。描画に依存しない（文字列を返すだけ）

/** 星の形（4つの角）の点の列 @param {number} cx @param {number} cy @param {number} r */
export function starPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? r * 0.32 : r; pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`); }
  return pts.join(' ');
}

/**
 * シンボルの SVG（金の箔の色）。ring：輪つき（表紙の形）か、星だけか
 * @param {{ ring?: boolean, size?: number, cls?: string }} [o]
 */
export function symbolSvg({ ring = true, size = 64, cls = 'sr-symbol' } = {}) {
  const id = 'srg' + Math.random().toString(36).slice(2, 7), R = 100;
  const grad = `<defs><linearGradient id="${id}" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#fbe7a6"/><stop offset=".5" stop-color="#e2b65a"/><stop offset="1" stop-color="#a7782c"/></linearGradient></defs>`;
  let body = '';
  if (ring) {
    body += `<g class="sy-ring"><circle cx="0" cy="0" r="${R}" fill="none" stroke="url(#${id})" stroke-width="1.7"/><circle cx="0" cy="0" r="${R * 0.86}" fill="none" stroke="url(#${id})" stroke-width="0.9"/>`;
    for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6, rr = i % 3 ? R * 0.054 : R * 0.092; body += `<polygon points="${starPoints(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, rr)}" fill="url(#${id})"/>`; }
    body += `</g><polygon class="sy-star" points="${starPoints(0, 0, R * 0.38)}" fill="url(#${id})"/>`;
  } else body += `<polygon points="${starPoints(0, 0, R)}" fill="url(#${id})"/>`;
  return `<svg class="${cls}" viewBox="-104 -104 208 208" width="${size}" height="${size}" aria-hidden="true">${grad}${body}</svg>`;
}
