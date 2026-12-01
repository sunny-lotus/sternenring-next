// 荷分けの点の目安（格の線を決めるため）。1回押すのにかかる時間と、まちがう割合を変えて、60秒の点のまん中を出す。使い方：node tools/sim-niwake.mjs
import { makeCrate, crateScore, PLAY_MS, STUN_MS, RUSH_MS } from '../src/ui/niwake.js';
export function simulate(pressMs, missRate, seed = 1) {
  let s = seed * 9973 + 7; const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let t = 0, score = 0, combo = 0, n = 0, frontAt = 0; let c = makeCrate(rng, 0);
  while (t < PLAY_MS) {
    t += pressMs; if (t >= PLAY_MS) break;
    if (rng() < missRate) { combo = 0; t += STUN_MS; continue; }
    if (--c.left > 0) continue;
    combo++; n++; score += crateScore(c.kind, combo, c.kind === 'rush' && t - frontAt <= RUSH_MS); frontAt = t; c = makeCrate(rng, t);
  }
  return { score, n };
}
if (process.argv[1] && process.argv[1].endsWith('sim-niwake.mjs')) for (const [ms, miss] of [[1200, 0.1], [900, 0.08], [700, 0.06], [550, 0.05], [420, 0.04]]) {
  const rs = Array.from({ length: 200 }, (_, i) => simulate(ms, miss, i + 1).score).sort((a, b) => a - b);
  console.log(`${ms}ms まちがい${miss * 100}%： 下 ${rs[20]}　まん中 ${rs[100]}　上 ${rs[180]}`);
}
