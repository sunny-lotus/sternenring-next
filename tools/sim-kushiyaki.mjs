// 串焼き屋の屋台の点数のしらべ（2026-12-01）：人の手の速さ（1回の操作にかかる秒）を変えて60秒を何度も遊ばせ、点数の目安を出す。
// 決まりは src/ui/kushiyaki.js と同じ（cookZone・serveCheck・scoreFor・makeOrder・COOK_PER_SEC・PLAY_MS・お客さんの待つ長さ）。描画はしない。
// 使い方：node tools/sim-kushiyaki.mjs
import { cookZone, serveCheck, scoreFor, makeOrder, specialOf, SPECIAL, COOK_PER_SEC, PLAY_MS, MEATS } from '../src/ui/kushiyaki.js';

/** @param {number} act 1回の操作の秒 @param {number} seed */
function play(act, seed) {
  let s = seed; const rng = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const dt = 50; let t = 0, busy = 0, score = 0, combo = 0, served = 0;
  const grill = [null, null, null, null], hand = [], cust = [null, null, null], spawn = [0, 700, 1400];
  const want = () => cust.filter(Boolean);
  while (t < PLAY_MS) {
    t += dt;
    for (const g of grill) if (g) g.cook += COOK_PER_SEC * dt / 1000;
    cust.forEach((c, i) => { if (!c) { spawn[i] -= dt; if (spawn[i] <= 0) { const o = makeOrder(rng, false), sp = specialOf(rng, t, false), w0 = Math.max(14000, 24000 - t / 6); if (sp === 'big') o.n = SPECIAL.big.n; const w = sp === 'rush' ? Math.round(w0 * SPECIAL.rush.wait) : w0; cust[i] = { ...o, wait: w, left: w, sp }; } return; } c.left -= dt; if (c.left <= 0) { cust[i] = null; spawn[i] = 1500; combo = 0; } });
    if (busy > 0) { busy -= dt; continue; }
    // 1回に一つだけする（人の手）。優先：渡せるなら渡す → 味のない串に味 → 焼けた串を取る → 足りない肉を焼く
    const ci = cust.findIndex((c) => c && serveCheck(c, hand).ok);
    if (ci >= 0) { const c = cust[ci], r = serveCheck(c, hand), just = r.use.filter((k) => cookZone(hand[k].cook) === 'just').length; for (const k of [...r.use].sort((a, b) => b - a)) hand.splice(k, 1); combo++; score += Math.round(scoreFor(c.n, just, c.left / c.wait, combo) * (c.sp ? SPECIAL[c.sp].mul : 1)); served++; cust[ci] = null; spawn[ci] = 900; busy = act * 1000; continue; }
    const hf = hand.findIndex((h) => !h.flavor);
    if (hf >= 0) { const need = want().find((c) => c.meat === hand[hf].meat); hand[hf].flavor = need ? need.flavor : 'たれ'; busy = act * 1000; continue; }
    const gi = grill.findIndex((g) => g && (cookZone(g.cook) === 'just' || cookZone(g.cook) === 'done' || cookZone(g.cook) === 'burnt'));
    if (gi >= 0 && hand.length < 3) { const g = grill[gi]; grill[gi] = null; if (cookZone(g.cook) === 'burnt') score = Math.max(0, score - 20); else hand.push({ meat: g.meat, cook: g.cook, flavor: null }); busy = act * 1000; continue; }
    const needMeats = want().flatMap((c) => Array(c.n).fill(c.meat));
    for (const x of [...hand.map((h) => h.meat), ...grill.filter(Boolean).map((g) => g.meat)]) { const k = needMeats.indexOf(x); if (k >= 0) needMeats.splice(k, 1); }
    const ei = grill.indexOf(null);
    if (ei >= 0 && needMeats.length) { grill[ei] = { meat: needMeats[0] || MEATS[0], cook: 0 }; busy = act * 1000; continue; }
  }
  return { score, served };
}

for (const [name, act] of [['ゆっくり（1.6秒）', 1.6], ['ふつう（1.0秒）', 1.0], ['上手（0.6秒）', 0.6], ['とても上手（0.4秒）', 0.4]]) {
  const runs = Array.from({ length: 40 }, (_, i) => play(act, 1000 + i * 7919));
  const sc = runs.map((r) => r.score).sort((a, b) => a - b), sv = runs.map((r) => r.served);
  console.log(`${name}：点 ${sc[0]}〜${sc[sc.length - 1]}（まん中 ${sc[20]}）　渡した組 平均 ${(sv.reduce((a, b) => a + b, 0) / sv.length).toFixed(1)}`);
}
