// @ts-check
// 森のはしの鹿のふるまい（2026-12-11 779-551）。草を食べる → ときどき顔を上げる → 少し歩く。人が近づくと顔を上げて見つめ、もっと近づくと森へはねて逃げる。人がはなれてしばらくすると、森から歩いてもどる
export const DEER_LOOK = 7, DEER_FLEE = 4.4, DEER_REST = 20;
/** マップごとの、食べる所（home）と森へ入る所（out）。out は木と木のあいだ @type {Record<string, {home:[number,number], out:[number,number]}>} */
export const DEER_AT = { 'meadow-s': { home: [28.8, 4.3], out: [32.4, 1.1] } };
const RUN = 6, WALK = 0.9, CYC = [7, 2.2, 1.5]; // 走る・歩く速さ（マス/秒）、食べる・見る・歩くの長さ（秒）
/** @param {{home:[number,number], out:[number,number]}} at */
export const deerStart = (at) => ({ at, mode: 'feed', t: 0, x: at.home[0], y: at.home[1], dir: -1, pose: /** @type {'stand'|'graze'|'walk1'|'walk2'|'leap'} */ ('graze'), hop: 0, alpha: 1 });
/** 1コマ進める @param {ReturnType<typeof deerStart>} d @param {number} dt 秒 @param {{x:number,y:number}[]} people @param {boolean} [calm] 動きを減らす設定 */
export function deerStep(d, dt, people, calm = false) {
  const { home, out } = d.at; let near = 99, px = d.x; for (const p of people) { const q = Math.hypot(p.x - d.x, p.y - d.y); if (q < near) { near = q; px = p.x; } }
  const go = (/** @type {number} */ tx, /** @type {number} */ ty, /** @type {number} */ v) => { const dx = tx - d.x, dy = ty - d.y, L = Math.hypot(dx, dy), s = Math.min(L, v * dt); if (L > 0.001) { d.x += dx / L * s; d.y += dy / L * s; if (Math.abs(dx) > 0.05) d.dir = dx > 0 ? 1 : -1; } return L - s; };
  const set = (/** @type {string} */ m) => { d.mode = m; d.t = 0; };
  d.t += dt; d.hop = 0;
  if ((d.mode === 'feed' || d.mode === 'look' || d.mode === 'back') && near < DEER_FLEE) set('flee');
  else if (d.mode === 'feed' && near < DEER_LOOK) set('look');
  if (d.mode === 'look') { d.pose = 'stand'; d.alpha = 1; d.dir = px > d.x ? 1 : -1; if (near > DEER_LOOK + 0.8 && d.t > 1.5) set('feed'); }
  if (d.mode === 'feed') {
    d.alpha = 1; const c = d.t % (2 * (CYC[0] + CYC[1] + CYC[2])), half = CYC[0] + CYC[1] + CYC[2], u = c % half, side = c < half ? -1 : 1; // 行って、もどって、でひとめぐり
    if (u < CYC[0]) d.pose = 'graze'; else if (u < CYC[0] + CYC[1] || calm) d.pose = 'stand'; else { go(home[0] + (side < 0 ? -1.3 : 0), home[1], WALK); d.pose = Math.floor(d.t * 3.2) % 2 ? 'walk1' : 'walk2'; }
  }
  if (d.mode === 'flee') {
    const L0 = Math.hypot(out[0] - home[0], out[1] - home[1]), left = calm ? Math.max(0, L0 * (1 - d.t / 0.8)) : go(out[0], out[1], RUN); d.pose = calm ? 'stand' : 'leap'; d.hop = calm ? 0 : Math.abs(Math.sin(d.t * 7)) * 0.45; d.alpha = calm ? Math.max(0, 1 - d.t / 0.8) : Math.min(1, left / 1.4);
    if (left < 0.02) { d.alpha = 0; [d.x, d.y] = out; set('gone'); }
  }
  if (d.mode === 'gone') { d.alpha = 0; if (d.t > DEER_REST && people.every((p) => Math.hypot(p.x - home[0], p.y - home[1]) > DEER_LOOK + 1)) set('back'); }
  if (d.mode === 'back') { d.alpha = Math.min(1, d.t / 1.2); d.pose = Math.floor(d.t * 3.2) % 2 ? 'walk1' : 'walk2'; if (calm) { [d.x, d.y] = home; set('feed'); } else if (go(home[0], home[1], WALK) < 0.02) set('feed'); }
  return d;
}
