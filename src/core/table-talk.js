// 食卓の会話（2026-12-11 779-546 自動改善）：向かい合って座る二人が、かわるがわる話す。しぐさの時間割だけをここで決め、絵を傾けるのは three-stage の updateSitters
// 1まわり 14 秒：0〜4 話す側 a（身を乗り出して小さくゆれる）・b はうなずく → 4.6〜8.6 入れかわり → 9.2〜10.8 二人で笑う → 休む
const CYCLE = 14;
/** 向かい合う相手を探す：右向きの人と、その右にいる左向きの人（同じ卓＝奥行きがほぼ同じで、7マスより近い。いちばん近い人）
 * @param {{x:number,z:number,dir:string}[]} list @returns {number[]} それぞれの相手の番号（いなければ -1） */
export function tablePairs(list) {
  const out = list.map(() => -1);
  list.forEach((a, i) => {
    if (a.dir !== 'right') return; let best = -1, bd = 7;
    list.forEach((b, j) => { const d = b.x - a.x; if (b.dir === 'left' && out[j] < 0 && Math.abs(b.z - a.z) < 0.6 && d > 0.5 && d < bd) { bd = d; best = j; } });
    if (best >= 0) { out[i] = best; out[best] = i; }
  });
  return out;
}
/** いまのしぐさ。lean＝前への傾き（0〜1）、shake＝笑って肩がゆれる量（0〜1）
 * @param {number} t 秒（卓ごとにずらす） @param {number} side 0＝先に話す人、1＝あとの人、-1＝ひとりの客（ときどき皿のほうへかがむ） */
export function tableTalk(t, side) {
  const u = ((t % CYCLE) + CYCLE) % CYCLE, arc = (/** @type {number} */ a, /** @type {number} */ b) => u > a && u < b ? Math.min(1, (u - a) / 0.5, (b - u) / 0.5) : 0;
  if (side < 0) return { lean: 0.8 * arc(2, 4.2) + 0.8 * arc(8, 9.6), shake: 0 };
  const mine = side === 0 ? [0, 4] : [4.6, 8.6], his = side === 0 ? [4.6, 8.6] : [0, 4];
  const talk = arc(mine[0], mine[1]) * (0.6 + 0.25 * Math.sin(u * 5.2)), v = u - his[0], nod = arc(his[0], his[1]) * Math.max(0, Math.sin(v * Math.PI / 0.7)) * (v % 2.8 < 1.4 ? 0.9 : 0); // 二度うなずいて、少し休む
  return { lean: talk + nod, shake: arc(9.2, 10.8) };
}
