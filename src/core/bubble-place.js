// @ts-check
/**
 * 頭の上の吹き出しの横の位置（2026-12-03）。吹き出しはまん中を基準に置くので、自分の幅の半分＋8px まで画面の中に収める。
 * しっぽ（::after）は話す人の方へずらす（吹き出しのはしから 30px より外へは出さない）。描画に依存しないのでテストできる。
 * @param {number} vw 画面の幅
 * @param {number} w 吹き出しの幅
 * @param {number} sx 話す人の頭の x
 * @returns {{ cx: number, dx: number }} cx：吹き出しのまん中の x、dx：しっぽのずれ
 */
export function bubbleX(vw, w, sx) {
  const hw = w / 2 + 8, lo = Math.max(60, hw), hi = Math.max(lo, vw - Math.max(60, hw));
  const cx = Math.min(hi, Math.max(lo, sx));
  const dx = Math.max(-hw + 30, Math.min(hw - 30, sx - cx));
  return { cx: Math.round(cx), dx: Math.round(dx) };
}

/**
 * 吹き出しの縦の位置（しっぽの先の y）。頭の上に置き、上にはみ出す時だけ下げる。
 * 地名の札が出ている画面では札（上から約 45px）の下まで、札の無いスマホでは画面の上のふちまで上げて、話す人の顔をなるべく隠さない（2026-12-09）。
 * @param {number} h 吹き出しの高さ
 * @param {number} sy 話す人の頭の y
 * @param {boolean} title 地名の札が出ているか
 */
export function bubbleY(h, sy, title) { return Math.round(Math.max(h + (title ? 74 : 28), sy)); }
