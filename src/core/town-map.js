// @ts-check
// 町の地図（2026-11-30 サニー「地図を作成したい」→ 遊ぶ人が見る町の地図）。
// 外の地図（kind が interior でないもの）どうしの出入口のつながりから、区画をマス目に並べる。描画にも保存にも依存しない。
// 並べ方：まん中の区画を (0,0) に置き、出入口が地図のどの辺にあるか（西の辺の出口＝相手は西どなり）で、となりのマスへ置いていく。
// 先に置いた区画とぶつかったら、ほかのとなりとの関係から空いているマスを選ぶ（銀鹿亭前は、中央広場の西ではなく、西の通りの南に入る）。
// 区画の並びは、いまある仮の地図のつながりを写しただけ（正本の町の形を決めるものではない）。

const SIDE = /** @type {Record<string, number[]>} */ ({ W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] });

/** 出口が地図のどの辺にあるか @param {any} m @param {any} e */
export function exitSide(m, e) {
  if (e.x <= 0) return 'W'; if (e.x >= m.width - 1) return 'E'; if (e.y <= 0) return 'N'; if (e.y >= m.height - 1) return 'S'; return null;
}
const target = (/** @type {any} */ e) => e.to?.map || e.map || e.target || null;
const isOut = (/** @type {any} */ m) => !!m && m.kind !== 'interior';

/** 建物の中にいるとき、その建物がある外の区画 @param {Record<string, any>} maps @param {string} id */
export function outsideOf(maps, id) {
  const seen = new Set([id]); let q = [id];
  while (q.length) {
    const next = [];
    for (const k of q) { const m = maps[k]; if (!m) continue; if (isOut(m)) return k; for (const e of m.exits || []) { const t = target(e); if (t && !seen.has(t)) { seen.add(t); next.push(t); } } }
    q = next;
  }
  return null;
}

/**
 * @param {Record<string, any>} maps
 * @param {{ center: string, prefix?: string }} o center：まん中に置く区画。prefix：町の区画の id の頭（これで始まる外の地図だけ並べる）
 * @returns {{ cells: { id: string, title: string, x: number, y: number }[], links: [string, string][], gates: { from: string, side: string, to: string, title: string }[] }}
 */
export function townLayout(maps, { center, prefix = '', exclude = /** @type {string[]} */ ([]) }) {
  /* exclude：同じ頭の名前でも、町の壁の外の区画（東門の外の王道）は町のマス目に入れず、門の出口として出す（2026-11-30 サニー「北東と南東の右がない」） */
  const inTown = (/** @type {string} */ id) => isOut(maps[id]) && id.startsWith(prefix) && !exclude.some((x) => id.startsWith(x));
  /** @type {Map<string, number[]>} */ const pos = new Map([[center, [0, 0]]]);
  const taken = () => new Set([...pos.values()].map((p) => p.join(',')));
  // その区画から見た、となりの区画の向き（自分の出口の辺）
  const nbrs = (/** @type {string} */ id) => { const m = maps[id], out = []; for (const e of m.exits || []) { const t = target(e), s = exitSide(m, e); if (t && s && inTown(t) && t !== id) out.push({ t, s }); } return out; };
  for (let guard = 0; guard < 200; guard++) {
    let placed = false;
    // 置いた順に、となりを置いていく
    for (const id of [...pos.keys()]) {
      for (const { t } of nbrs(id)) {
        if (pos.has(t)) continue;
        // t の置き場所の候補：t から見て「s の向きに n がいる」＝ t は n の反対がわ
        const cand = [];
        for (const { t: n, s } of nbrs(t)) { const p = pos.get(n); if (p) cand.push([p[0] - SIDE[s][0], p[1] - SIDE[s][1]]); }
        const used = taken(), free = cand.filter((c) => !used.has(c.join(',')));
        if (!free.length) continue;
        // いちばん多くのとなりと合う候補
        const score = (/** @type {number[]} */ c) => cand.filter((k) => k[0] === c[0] && k[1] === c[1]).length;
        free.sort((a, b) => score(b) - score(a));
        pos.set(t, free[0]); placed = true;
      }
    }
    if (!placed) break;
  }
  const short = (/** @type {string} */ t) => String(t || '').replace(/^(ノルン|エルデ森林)・/, '').replace(/（.*?）/g, '');
  const cells = [...pos.entries()].map(([id, p]) => ({ id, title: short(maps[id].title), x: p[0], y: p[1] }));
  /** @type {[string, string][]} */ const links = []; const seen = new Set();
  /** @type {{ from: string, side: string, to: string, title: string }[]} */ const gates = [];
  for (const id of pos.keys()) {
    const m = maps[id];
    for (const e of m.exits || []) {
      const t = target(e), s = exitSide(m, e); if (!t || !isOut(maps[t]) || t === id) continue;
      if (pos.has(t)) { const k = [id, t].sort().join('|'); if (!seen.has(k)) { seen.add(k); links.push([id, t]); } }
      else if (s && !gates.some((g) => g.from === id && g.to === t)) gates.push({ from: id, side: s, to: t, title: short(maps[t].title) }); // 町の外へ出る門
    }
  }
  return { cells, links, gates };
}

/**
 * いま立っている所を、区画の中の割合（0〜1）で返す（地図の赤い点。2026-11-30）。
 * 外にいれば主人公の位置、建物の中にいれば、その建物へ続く入口（外の区画の出口のうち、たどると今の部屋に着くもの）。分からなければ null
 * @param {Record<string, any>} maps @param {string} outsideId @param {string} mapId @param {{x:number,y:number}} at
 */
export function spotIn(maps, outsideId, mapId, at) {
  const o = maps[outsideId]; if (!o) return null;
  const rate = (/** @type {number} */ x, /** @type {number} */ y) => ({ u: Math.max(0, Math.min(1, (x + 0.5) / o.width)), v: Math.max(0, Math.min(1, (y + 0.5) / o.height)) });
  if (mapId === outsideId) return rate(at.x, at.y);
  for (const e of o.exits || []) {
    const t = target(e); if (!t || isOut(maps[t])) continue;
    const seen = new Set([t]); let q = [t], hit = false;
    while (q.length && !hit) { const next = []; for (const k of q) { if (k === mapId) { hit = true; break; } for (const x of maps[k]?.exits || []) { const n = target(x); if (n && !seen.has(n) && !isOut(maps[n])) { seen.add(n); next.push(n); } } } q = next; }
    if (hit) return rate(e.x, e.y);
  }
  return null;
}

/**
 * 行ったことのある区画の記録（2026-11-30 サニー「いったところだけ」：地図からワープできるのは、一度歩いて入った区画だけ）。
 * いまいる地図（建物の中なら、その建物がある外の区画）に「行った」の旗（visited.<区画の id>）を立てる。新しく立てたら true
 * @param {Record<string, any>} flags @param {Record<string, any>} maps @param {string} mapId
 */
export function markVisited(flags, maps, mapId) {
  const o = outsideOf(maps, mapId); if (!o || flags['visited.' + o]) return false;
  flags['visited.' + o] = true; return true;
}
/** その区画に行ったことがあるか @param {Record<string, any>} flags @param {string} id */
export const hasVisited = (flags, id) => !!flags['visited.' + id];
