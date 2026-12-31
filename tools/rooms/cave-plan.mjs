// 洞窟のダンジョン（ためし。2026-12-31 サニー「１枚絵の形式で」「影渡りだけでない謎解き」「何層かある」「洞窟のそばに洞窟ダンジョン本」）の間取り。
// ここの数字から、地図（tools/gen-cave-maps.mjs）と絵の形（tools/rooms/cave.mjs）の両方を作る。
// rows：数字＝床の高さ（1段 0.7マス）、#＝かべ・物、英字＝出入口（doors に高さと行き先）。
// 謎の芯は「水」：入口で水をぬくことを知る → 大空洞の水をぬくと、下の水路に水がたまる。いかだは水といっしょに上がる。
// 旗：test.cave.in（入口の池の水をぬいた）、test.cave.drain（大空洞の水を下へ落とした。もう一度回すと上へもどる）
export const HU = 0.7;
export const IN = 'test.cave.in', DRAIN = 'test.cave.drain', WON = 'test.cave.won';
export const ROOMS = {
  front: { id: 'test-cave-front', title: '洞窟の前（ためし）', rows: [
    '########################', '########################', '########################', '########################', '########################', '####0000###########0####', '###00000000AB0000000####', '##00000000000000000000##', '##000000000000000000000#', '#0000000000000000000000#', '#0000000000000000000000#', '##000000000000000000000#', '###0000000000000000000##', '#####00000000000000#####', '########################', '########################'],
    doors: { A: { h: 0, id: 'book', dir: 'up', to: ['r1', 'out'], at: [11, 7, 'down'] }, B: { h: 0, id: 'book-end', dir: 'up', to: ['r5', 'light'], at: [12, 7, 'down'] } }, spawn: [6, 10, 'right'] }, // 前庭だけは1枚絵ではなく、いつもの頁の上（2026-12-31 サニー「ダンジョンに入るまでは、いつもの頁の上です」）
  r1: { id: 'test-cave-1', title: '洞窟・入口（ためし）', rows: [
    '############', '############', '#2#20000022#', '#2221000122B', 'A2221000122#', '#22200000222'.slice(0, 11) + '#', '#22200000222'.slice(0, 11) + '#', '############'],
    doors: { A: { h: 2, id: 'out', dir: 'left', to: ['front', 'book'], at: [1, 4, 'right'] }, B: { h: 2, id: 'deep', dir: 'right', to: ['r2', 'up'], at: [10, 3, 'left'] } },
    wheel: { x: 2, y: 2, h: 2, flag: IN }, pool: { x0: 4, x1: 9, z0: 2, z1: 7, h: 2, dryFlag: IN, dry: true }, spawn: [2, 4, 'right'] },
  r2: { id: 'test-cave-2', title: '洞窟・大空洞（ためし）', rows: [
    '################', '################', '#3333333333#333#', 'A33333333333333#', '#033000022000000'.slice(0, 15) + '#', '#033000011000000'.slice(0, 15) + '#', '#033000000000000'.slice(0, 15) + '#', '##3300000000000B', '#33300000000000#', '################'],
    doors: { A: { h: 3, id: 'up', dir: 'left', to: ['r1', 'deep'], at: [1, 3, 'right'] }, B: { h: 0, id: 'down', dir: 'right', to: ['r3', 'up'], at: [14, 7, 'left'] } },
    wheel: { x: 11, y: 2, h: 3, flag: DRAIN }, pool: { x0: 1, x1: 15, z0: 4, z1: 9, h: 3, dryFlag: DRAIN, dry: true }, raft: { x: 2, y: 4, w: 2, d: 3, h: 3 }, treasure: [1, 7], spawn: [2, 3, 'right'] },
  r3: { id: 'test-cave-3', title: '洞窟・下の水路（ためし）', rows: [
    '##############', '#####C########', '#333000123333#', '#333000003333#', 'A333000003333B', '#333333333333#', '#333000003333#', '##############'],
    doors: { A: { h: 3, id: 'up', dir: 'left', to: ['r2', 'down'], at: [1, 4, 'right'] }, B: { h: 3, id: 'side', dir: 'right', to: ['r4', 'back'], at: [12, 4, 'left'] }, C: { h: 0, id: 'low', dir: 'up', to: ['r5', 'up'], at: [5, 2, 'down'] } },
    pool: { x0: 4, x1: 9, z0: 2, z1: 7, h: 3, dryFlag: DRAIN, dry: false }, raft: { x: 4, y: 5, w: 5, d: 1, h: 3 }, spawn: [2, 4, 'right'] },
  r4: { id: 'test-cave-4', title: '洞窟・奥の回廊（ためし）', rows: [
    '##############', '##############', '#0000000012#2#', 'A000000001222#', '#000000001222#', '#000000001222#', '##############'],
    doors: { A: { h: 0, id: 'back', dir: 'left', to: ['r3', 'side'], at: [1, 3, 'right'] } }, wheel: { x: 11, y: 2, h: 2, flag: DRAIN }, foe: { id: 'cave-pack', x: 6, y: 3, w: 1, battle: 'ch1swarm', symbol: ['sr-pup'], look: [5, 2, 3, 2, 1.7] }, spawn: [1, 4, 'right'] },
  r5: { id: 'test-cave-5', title: '洞窟・守り手の間（ためし）', rows: [
    '##############', '########B#####', '######000000##', '######000000##', '########00####', '#####00000000#', '#33##00000000#', 'A332100000000#', '#332100000000#', '##############'],
    doors: { A: { h: 3, id: 'up', dir: 'left', to: ['r3', 'low'], at: [1, 7, 'right'] }, B: { h: 0, id: 'light', dir: 'up', to: ['front', 'book-end'], at: [8, 2, 'down'] } },
    foe: { id: 'cave-guard', x: 8, y: 4, w: 2, battle: 'ch1normal', symbol: ['sr-norma'], look: [7, 4, 4, 1, 3], win: WON }, spawn: [2, 8, 'right'] },
};
for (const r of Object.values(ROOMS)) { r.w = Math.max(...r.rows.map((s) => s.length)); r.h = r.rows.length; if (r.rows.some((s) => s.length !== r.w)) throw Error(r.id + ' の行の長さ ' + r.rows.map((s) => s.length)); }
/** そのマスの床の高さ（段）。かべは null */
export const hAt = (r, x, y) => { const c = r.rows[y]?.[x]; if (c === undefined || c === '#') return null; return r.doors[c] ? r.doors[c].h : +c; };
/** その部屋の池に水があるか @param {any} r @param {boolean} flag dryFlag の旗 */
export const isWet = (r, flag) => !!r.pool && (r.pool.dry ? !flag : flag);
/** 1枚の絵にするカメラ：歩ける所がぜんぶ（頭の上まで）入る画角をえらぶ */
export function camOf(r, o = {}) { let best = null; for (let z = -3; z <= 3; z += .1) { const c = cam1(r, { ...o, lookZ: z }); if (!best || c.fov < best.fov) best = c; } return best; } // 上下のあまりが少ない向きをさがす
function cam1(r, { pitch = 38, dist = 15, aspect = 1.6, mTop = .9, mSide = .93, lookZ = 0, lookY = .8 } = {}) {
  const cx = r.w / 2, look = [cx, lookY + .3 * Math.max(...r.rows.join('').replace(/\D/g, '').split('').map(Number)), r.h / 2 + .4 + lookZ], a = pitch * Math.PI / 180, eye = [cx, look[1] + Math.sin(a) * dist, look[2] + Math.cos(a) * dist];
  const f = [0, -Math.sin(a), -Math.cos(a)], u = [0, Math.cos(a), -Math.sin(a)]; let t = 0;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const h = hAt(r, x, y); if (h === null) continue; for (const [dx, up] of [[-.5, 0], [.5, 0], [0, 2.5]]) { const v = [x + .5 + dx - eye[0], h * HU + up - eye[1], y + .5 - eye[2]], z = v[1] * f[1] + v[2] * f[2], X = Math.abs(v[0]) / z / aspect / mSide, Y = Math.abs(v[1] * u[1] + v[2] * u[2]) / z / mTop; t = Math.max(t, X, Y); } }
  const R = (v) => Math.round(v * 1000) / 1000; return { eye: eye.map(R), look: look.map(R), fov: R(Math.atan(t) * 360 / Math.PI), aspect };
}
