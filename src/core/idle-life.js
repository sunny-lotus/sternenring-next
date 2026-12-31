// @ts-check
// 立ち止まった時の仲間の気づきと、カメラの見せ方の決まり（2026-12-31 サニー「全部やってほしい」＝学びからの改善案 A5〜A9）。
// 描画にも DOM にも依存しない（Node のテストで動く）。言葉は足さず、向きと小さな動きだけで伝える。

/** 仲間が、そばの調べられる物を見始めるまで・行き先のほうを向くまで・ひとりごとのしぐさをするまで（止まってからの秒） */
export const CURIO_AFTER = 0.7, GOAL_AFTER = 14, FIDGET_AFTER = 20;

/** いちばん近い、調べられる物（まだ見ていない物だけを渡す） @param {{x:number,y:number}[]} spots @param {{x:number,y:number}} p @param {number} [r] */
export function nearestSpot(spots, p, r = 3) {
  let best = null, bd = r + 0.001;
  for (const s of spots) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = s; } }
  return best;
}

/** 行き先のほうを向いている時か（ずっとではなく、9秒ごとに3秒） @param {number} idle 止まってからの秒 */
export const pointsGoal = (idle) => idle > GOAL_AFTER && (idle - GOAL_AFTER) % 9 < 3;

/** 人ごとのしぐさ。ナハト＝目をふせる、ヴォルト＝のび、フレア＝小さくはねる、セレナ＝首をかしげる、リヒト＝うなずく @type {Record<string,string>} */
const FIDGET = { nacht: 'droop', volt: 'stretch', flare: 'hop', serena: 'tilt', licht: 'nod' };
/** いまのしぐさ（kind と、深さ 0〜1）。12秒に1回、2秒ほど。人ごとに時をずらす @param {string} id @param {number} idle @returns {{kind:string,k:number}|null} */
export function fidget(id, idle) {
  const kind = FIDGET[id]; if (!kind) return null;
  const u = (idle - FIDGET_AFTER - Object.keys(FIDGET).indexOf(id) * 2.4) % 12;
  if (idle < FIDGET_AFTER + Object.keys(FIDGET).indexOf(id) * 2.4 || u > 2) return null;
  const s = Math.sin(Math.PI * u / 2);
  return { kind, k: kind === 'hop' ? Math.abs(Math.sin(Math.PI * u)) * (u < 2 ? 1 : 0) : s * s * (3 - 2 * s) };
}

/** 歩く向きの先を見せる量（マス）。横は広く、手前へ歩く時は少し。奥はもう見えているので動かさない @type {Record<string,number[]>} */
export const LOOK_AHEAD = { left: [-1, 0], right: [1, 0], down: [0, 0.8], up: [0, 0] };
/** なめらかに近づける。始めも終わりもゆっくり @param {number} cur @param {number} to @param {number} dt @param {number} rate */
export const glide = (cur, to, dt, rate) => { const d = to - cur; return Math.abs(d) < 0.004 ? to : cur + d * (1 - Math.exp(-dt * rate)); };

/** まわりの広さ（0＝せまい、1＝ひらけている）。半径5マスの円の中で、歩ける所の割合から決める
 * @param {(x:number,y:number)=>boolean} floor @param {number} x @param {number} y */
export function openness(floor, x, y) {
  let n = 0, f = 0;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -5; dx <= 5; dx++) { if (dx * dx / 25 + dy * dy / 16 > 1) continue; n++; if (floor(x + dx, y + dy)) f++; }
  return Math.max(0, Math.min(1, (f / n - 0.72) / 0.2));
}
