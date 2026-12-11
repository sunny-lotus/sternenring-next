// @ts-check
// ブランコのゆれ（2026-12-11 779-566）：ふりこ。そばを人が歩くと、歩くほうへ押されて大きくゆれ、だんだん止まる。風でも少しゆれる
export const SWING_MAX = 0.62; // いちばん大きいかたむき（ラジアン。約36度）
/** @typedef {{a:number, v:number}} Swing かたむきと速さ */
/** @param {Swing} s @param {number} dt 秒 @param {number} push 押す力（右が＋） @param {number} [len] ひもの長さ（マス） @returns {Swing} */
export function swingStep(s, dt, push, len = 2.2) {
  let { a, v } = s; const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n, w2 = 9 / len; // 細かく分けて進める：コマが遅い時も、ゆれが大きくなっていかない
  for (let i = 0; i < n; i++) { v += (-w2 * Math.sin(a) - 0.32 * v + push) * h; a += v * h; if (Math.abs(a) > SWING_MAX) { a = Math.sign(a) * SWING_MAX; v *= -0.3; } }
  return { a, v };
}
