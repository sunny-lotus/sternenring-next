// 洞窟のダンジョンの絵の形。間取り（高さ・水・いかだ）は cave-plan.mjs の数字のとおりに積む。
// 使い方：node tools/bake-room.mjs "cave?r2-wet" <出す所> night 32 1080　（池のある部屋は wet / dry）
import { kit, M } from './kit.mjs';
import { ROOMS, HU, hAt, camOf } from './cave-plan.mjs';
const [key, mode] = (new URL(import.meta.url).search.slice(1) || 'r1-wet').split('-'), r = ROOMS[key], wet = mode === 'wet';
const K = kit(31 + key.charCodeAt(1) * 7), { P, box, cyl, sph, ell, cone, rod, path, rr, tint, lamp, R } = K;
export { P, M }; export const LAMPS = K.LAMPS, MOSS = .55, CAM = camOf(r, r.cam);
export const SUN = { off: true, from: [0, 1, 0], col: [0, 0, 0] };
export const AMB = (d) => { const t = Math.max(0, d[1]), f = Math.max(0, d[2] * .6 + d[1] * .5); return [.075 + .05 * t + .06 * f, .11 + .08 * t + .09 * f, .15 + .11 * t + .11 * f]; };
const RK = { r1: [.40, .38, .35], r2: [.33, .37, .41], r3: [.29, .36, .40], r4: [.38, .35, .36], r5: [.34, .31, .38] }[key], FL = RK.map((v) => v * 1.28), WD = [.30, .19, .10], WL = [.50, .33, .18], IR = [.20, .20, .22], CY = [.25, .85, .80];
const VEC = { left: [-1, 0], right: [1, 0], up: [0, -1] }, GO = { out: .3, deep: -.35, up: .4, down: -.35, side: .35, back: -.35, low: -.4, light: .4 };
// 出入口の先：3マスだけ続く段（上がる・下りる）
const tun = new Map(), doors = []; r.rows.forEach((s, y) => [...s].forEach((c, x) => { const d = r.doors[c]; if (!d) return; doors.push({ ...d, x, y }); for (let i = 1; i < 5; i++) tun.set(`${x + VEC[d.dir][0] * i},${y + VEC[d.dir][1] * i}`, d.h * HU + GO[d.id] * i); }));
const W = r.wheel, TR = r.treasure, spot = new Map(); if (W) spot.set(`${W.x},${W.y}`, W.h * HU); if (TR) spot.set(`${TR[0]},${TR[1]}`, r.pool.h * HU);
const raft = r.raft, onRaft = (x, y) => raft && x >= raft.x && x < raft.x + raft.w && y >= raft.y && y < raft.y + raft.d;
const H = (x, z) => { if (onRaft(x, z)) return 0; const s = spot.get(`${x},${z}`); if (s !== undefined) return s; const h = hAt(r, x, z); return h !== null ? h * HU : tun.get(`${x},${z}`) ?? null; };
const TOPH = Math.max(...r.rows.join('').replace(/\D/g, '').split('').map(Number)) * HU;
// 床と岩
for (let z = -3; z < r.h + 5; z++) for (let x = -8; x < r.w + 8; x++) { const h = H(x, z);
  if (h !== null) { box(x + .5, -4, z + .5, 1, h + 4, 1, M.ROCK, FL.map((v) => v * (tun.has(`${x},${z}`) ? .8 : 1)));
    { // 段のふち：低い方へ向いた角を、明るい石で見せる（どこが階段か、ひと目で分かるように）
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]]) { const q = H(x + dx, z + dz); if (q === null || q > h - .1) continue; const step = h - q < HU * 1.2, n = 3; for (let i = 0; i < n; i++) { const o = (i + .5) / n - .5; box(x + .5 + dx * .44 + (dx ? 0 : o), h - .10, z + .5 + dz * .44 + (dz ? 0 : o), dx ? .15 : 1 / n - .02, .10 + rr(.012, .03), dz ? .15 : 1 / n - .02, M.ROCK, tint(FL.map((v) => v * (step ? 1.42 : 1.12)), .92, 1.08)); } }
      if (R() < .35) ell(x + rr(.15, .85), h, z + rr(.15, .85), rr(.05, .11), rr(.03, .05), rr(.05, .09), M.ROCK, tint(FL, .8, 1.1)); }
    continue; }
  let cap = 99; for (let k = 1; k < 8; k++) { const q = H(x, z - k); if (q !== null) cap = Math.min(cap, q + .06 + (k - 1) * .55); } // 手前の岩は、奥の床をかくさない高さまで
  const side = Math.max(0, Math.max(-x, x - r.w + 1)), tall = TOPH + 3.0 + 1.5 * Math.abs(Math.sin(x * .8 + z * 1.7)) + side * .35 + Math.max(0, 1 - z) * 1.2 - Math.max(0, z - r.h * .55) * .55;
  if (tun.has(`${x},${z}`)) continue;
  const top = Math.min(cap, tall), low = cap < tall; if (top < -2.5) continue; box(x + .5, -4, z + .5, low ? 1.01 : .74, top + 4 - (low ? .04 : 1.2), low ? 1.01 : .74, M.ROCK, RK);
  if (low) { for (let i = 0; i < 3; i++) { const h2 = rr(.05, .22); if (i < 1) box(x + rr(.3, .7), top - .3, z + rr(.4, .7), rr(.4, .7), .3 + h2 * .6, rr(.3, .5), M.ROCK, tint(RK, .8, 1.12), rr(-.6, .6)); else ell(x + rr(.1, .9), top - .03, z + rr(.25, .9), rr(.12, .3), h2, rr(.12, .24), M.ROCK, tint(RK, .8, 1.1)); } }
  else for (let i = 0; i < 4; i++) { const f2 = i >> 1, w = rr(.50, .70), y = top - (f2 ? rr(.6, top * .62) : rr(0, 1)); box(x + .25 + (i % 2) * .5 + rr(-.05, .05), -3, z + .25 + f2 * .42 + rr(-.10, .06), w, y + 3, w * rr(.7, 1), M.ROCK, tint(RK, .84, 1.14), rr(-.5, .5)); if (R() < .4) ell(x + .5, y, z + .4, w * .7, .16, w * .6, M.ROCK, tint(RK, .9, 1.1)); } }
const glow = (x, y, z, s, c) => ell(x, y, z, s * .55, s, s * .55, M.GLOW, c);
const torch = (x, y, z, pow = 1) => { rod([x, y - .55, z], [x, y - .05, z + .08], .035, M.WOOD, WD); cyl(x, y - .08, z + .08, .07, .07, M.IRON, IR); glow(x, y + .10, z + .08, .13, [1, .62, .22]); glow(x, y + .06, z + .10, .08, [1, .86, .5]); lamp(x, y + .22, z + .26, pow * .85); };
const crystal = (x, y, z, n, s, pow = .25) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.28), q = rr(0, .26) * s; cone(x + Math.cos(a) * q, y - .03, z + Math.sin(a) * q, rr(.05, .11) * s, rr(.25, .8) * s, i % 3 ? M.CLAY : M.GLOW, i % 3 ? tint([.26, .62, .62], .8, 1.2) : [.10, .34, .34]); } if (pow) lamp(x, y + .5 * s, z + .35, pow, CY); };
{
  // 出入口：石のわくと、両わきのたいまつ
  for (const d of doors) { const h = d.h * HU, x = d.x + .5, z = d.y + .5;
    if (d.dir === 'up') { const lz = d.y + .35; for (const s of [-1, 1]) { box(x + s * .64, h - .1, lz, .3, 2.55, .42, M.ROCK, FL.map((v) => v * 1.12)); torch(x + s * 1.02, h + 1.65, d.y + 1.0, .8); } box(x, h + 2.4, lz, 1.9, .42, .5, M.ROCK, FL.map((v) => v * 1.18)); if (d.id === 'light') { lamp(x, h + 1.9, d.y - .6, 2.6, [.95, 1, .82]); glow(x, h + 1.5, d.y - 2.6, .9, [.8, .9, .72]); } }
    else { const s = d.dir === 'left' ? -1 : 1, lx = d.x + .5 + s * .35; box(lx, h - .1, z - .64, .42, 2.5, .3, M.ROCK, FL.map((v) => v * 1.12)); box(lx, h + 2.35, z - .1, .5, .36, 1.3, M.ROCK, FL.map((v) => v * 1.18)); torch(d.x + .5 - s * .62, h + 1.6, d.y - .02, .9); } }
  // ひかる石・つらら石・石じゅん
  for (let i = 0; i < 34; i++) { const x = rr(-1, r.w + 1), z = rr(-1, 1.9), X = Math.floor(x), Z = Math.floor(z); if (H(X, Z) !== null || H(X, Z + 1) !== null && R() < .7) continue; cone(x, TOPH + rr(.4, 2.2), z, rr(.12, .26), rr(.7, 1.8), M.ROCK, tint(RK, .9, 1.25)); }
}
// 水
if (r.pool) { const p = r.pool, y = p.h * HU - .20;
  if (wet) box((p.x0 + p.x1) / 2, 0, (p.z0 + p.z1) / 2, p.x1 - p.x0 - .01, y, p.z1 - p.z0 - .01, M.WATER, [0, 0, 0]);
  else for (let i = 0; i < 9; i++) { const x = rr(p.x0 + .7, p.x1 - .7), z = rr(p.z0 + .4, p.z1 - .4), h = H(Math.floor(x), Math.floor(z)); if (h !== 0 || onRaft(Math.floor(x), Math.floor(z))) continue; const X = Math.floor(x) + .5, Z = Math.floor(z) + .5; for (let j = 0; j < 3; j++) ell(X + rr(-.22, .22), .004, Z + rr(-.12, .12), rr(.2, .4), .012, rr(.12, .24), M.WATER, [0, 0, 0]); } // 水たまり
  // ぬれた跡：水のあった高さに、こい色の線
  if (!wet) for (let x = p.x0; x < p.x1; x++) { const h = H(x, p.z0 - 1); if (h === null) box(x + .5, y - .05, p.z0 + .02, 1, .07, .05, M.ROCK, RK.map((v) => v * .5)); } }
if (raft) { const p = r.pool, top = wet ? raft.h * HU : .30, cx = raft.x + raft.w / 2, cz = raft.y + raft.d / 2, long = raft.w >= raft.d, L = (long ? raft.w : raft.d) - .06, S = (long ? raft.d : raft.w) - .06, n = Math.round(S / .3);
  for (let i = 0; i < n; i++) { const o = ((i + .5) / n - .5) * S, q = L - rr(0, .1); box(cx + (long ? 0 : o), top - .13, cz + (long ? o : 0), long ? q : S / n - .03, .13, long ? S / n - .03 : q, M.WOOD, tint(WL, .85, 1.12)); }
  for (const e of [-1, 0, 1]) { const o = e * L * .36; box(cx + (long ? o : 0), top - .012, cz + (long ? 0 : o), long ? .16 : S, .035, long ? S : .16, M.WOOD, WD); }
  for (const e of [-1, 1]) for (const f of [-1, 1]) { const X = cx + e * (raft.w / 2 - .1), Z = cz + f * (raft.d / 2 - .1); cyl(X, top - .25, Z, .13, .22, M.WOOD, WD); }
  for (const e of [-1, 1]) rod([cx + e * (raft.w / 2 - .14), .0, raft.y - .02], [cx + e * (raft.w / 2 - .14), p.h * HU + .35, raft.y - .02], .035, M.IRON, IR); }
// 水門のハンドル：石の台に立てた、鉄の輪。くさりが水の中へのびる
if (W) { const x = W.x + .5, y = W.h * HU, z = W.y + .5, cy = y + 1.2; box(x, y, z - .12, .72, .34, .5, M.ROCK, FL.map((v) => v * 1.2)); box(x, y + .3, z - .16, .34, 1.02, .24, M.ROCK, FL); rod([x, cy, z - .1], [x, cy, z + .2], .075, M.IRON, IR);
  const n = 26, rad = .64, turn = .3 /* どの絵でも同じ向き。回る動きは描く時につける（painted-room.js の whl） */, at = (a) => [x + Math.cos(a) * rad, cy + Math.sin(a) * rad, z + .2]; for (let i = 0; i < n; i++) rod(at(i / n * 6.2832), at((i + 1) / n * 6.2832), .055, M.IRON, [.62, .24, .12]); for (let i = 0; i < 3; i++) { const a = turn + i * Math.PI / 3; rod(at(a), at(a + Math.PI), .036, M.IRON, [.55, .40, .20]); } for (let i = 0; i < 6; i++) sph(...at(turn + i * Math.PI / 3), .085, M.IRON, [.72, .52, .24]);
  sph(x, cy, z + .24, .11, M.IRON, [.72, .52, .24]); lamp(x - .1, cy + .9, z + .9, .32); }
if (TR) { const x = TR[0] + .5, y = r.pool.h * HU, z = TR[1] + .5; box(x, y, z, .78, .36, .5, M.WOOD, WL); ell(x, y + .36, z, .39, .2, .25, M.WOOD, WL); for (const o of [-.28, 0, .28]) box(x + o, y, z + .02, .07, .5, .52, M.IRON, [.62, .47, .2]); sph(x, y + .34, z + .28, .06, M.IRON, [.8, .62, .26]); torch(x + .95, y + 1.6, z - .4, .5); }
const C = { r1: [[3.55, 2, 1.8, 7, .8], [9.9, 2, 1.7, 7, .9]], r2: [[5.6, 0, 4.5, 11, 1.2], [13.6, 0, 4.7, 13, 1.4], [6.4, 3, 1.75, 9, 1], [14.2, 3, 2.4, 7, .8]], r3: [[8.6, 3, 1.7, 9, 1.1], [1.6, 3, 1.7, 11, 1.2], [11.6, 3, 1.75, 8, 1]], r4: [[2.4, 0, 1.75, 12, 1.3], [7.6, 0, 1.75, 9, 1.1], [12.9, 2, 1.8, 6, .8]], r5: [[5.7, 0, 4.6, 10, 1.2], [12.2, 0, 4.4, 12, 1.4], [6.4, 0, 1.7, 8, 1.1], [11.2, 0, 1.7, 8, 1.1], [3.6, 3, 5.7, 6, .8]] }[key];
for (const k of tun.keys()) { const [x, z] = k.split(',').map(Number), h = tun.get(k), side = z >= 1; if (!side) box(x + .5, h + 3, z + .5, 1.1, TOPH + 3, 1, M.ROCK, RK); } // 奥へのびる通路の上の岩
if (C) for (const [x, h, z, n, s] of C) crystal(x, h * HU, z, n, s, .34);
if (key === 'r5') for (const s of [-1, 1]) { const x = 9 + s * 1.32; for (let i = 0; i < 7; i++) ell(x, .2 + i * .42, 4.35, .36 - .03 * i + .04 * (i % 2), .28, .34, M.ROCK, tint(FL, .9, 1.1)); torch(x, 1.7, 4.85, .7); }
if (key === 'r5') torch(3.9, 3.3, 7.08, .8); // 階段の灯り。上の行は守り手の立つ門
if (key === 'r2') for (const x of [3.5, 9.0]) torch(x, 3.75, 2.0, .7);
if (key === 'r4') for (const x of [3.4, 5.2, 9.4]) torch(x, 1.7, 2.0, .7);
