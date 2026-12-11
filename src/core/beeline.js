// @ts-check
// みつばちの行き来（2026-12-11 779-564）：巣の口を出る → ゆれながら花へ → 花にとまる → 巣へ帰る → しばらく巣の中。時計だけで決まるので、覚えておく物がない
/** @typedef {{x:number, y:number, h:number}} Spot 場所（地面の x・奥行き y・高さ h） */
export const BEE_TRIP = { out: 3.2, sip: 3.6, back: 3.2, home: 2 };
const LOOP = BEE_TRIP.out + BEE_TRIP.sip + BEE_TRIP.back + BEE_TRIP.home;
const pick = (/** @type {number} */ a, /** @type {number} */ n) => { const v = Math.sin(a * 127.1 + 311.7) * 43758.5453; return Math.floor((v - Math.floor(v)) * n); };
/** i 匹めのみつばちの、いまの場所。巣の中なら null @param {number} i @param {number} now 秒 @param {Spot[]} hives @param {Spot[]} blooms @param {boolean} [calm] 動きを減らす：ゆれない */
export function beeAt(i, now, hives, blooms, calm = false) {
  const T = now + i * 1.73, n = Math.floor(T / LOOP), u = T - n * LOOP, A = hives[i % hives.length], B = blooms[pick(i * 17 + n, blooms.length)], { out, sip, back } = BEE_TRIP; if (!A || !B) return null;
  if (u >= out + sip + back) return null;
  if (u >= out && u < out + sip) return { ...B, rest: true, dir: B.x >= A.x ? 1 : -1 };
  const going = u < out, k = going ? u / out : 1 - (u - out - sip) / back, e = k * k * (3 - 2 * k), s = calm ? 0 : Math.sin(Math.PI * k);
  return { x: A.x + (B.x - A.x) * e + 0.28 * s * Math.sin(u * 5.1 + i), y: A.y + (B.y - A.y) * e + 0.12 * s * Math.sin(u * 3.3 + i * 2), h: A.h + (B.h - A.h) * e + s * (0.45 + 0.16 * Math.sin(u * 7.3 + i)), rest: false, dir: (B.x >= A.x) === going ? 1 : -1 };
}
