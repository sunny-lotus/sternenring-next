// @ts-check
// 歩いているあいだの短い掛け合いと、ヴォルトに聞くヒント（2026-12-31 改善案B2・B4・B5、文はシナリオ室 data/walk-talk.json）。
// 選ぶ所だけ。描画に依存しないのでテストできる。出すのは src/ui/walk-bubble.js

/** @param {Record<string, boolean>|undefined} want @param {Record<string, any>} flags */
const has = (want, flags) => Object.entries(want || {}).every(([k, v]) => !!flags[k] === v);

/**
 * いま話せる掛け合い（まだ話していないもの）。上にある組ほど先
 * @param {any} data @param {{ mapId: string, flags: Record<string, any>, steps: number, party: string[] }} s steps：この地図に入ってから・前の掛け合いから歩いた数
 * @returns {{ id: string, lines: { who: string, text: string }[] } | null}
 */
export function pickTalk(data, { mapId, flags, steps, party }) {
  for (const g of data.groups || []) {
    if (!new RegExp(g.maps).test(mapId) || !has(g.when, flags) || (g.not || []).some((/** @type {any} */ n) => has(n.flags, flags))) continue;
    const t = g.talks.find((/** @type {any} */ x) => !flags['walk.' + x.id] && x.lines.every((/** @type {any} */ l) => party.includes(l.who)));
    if (t) return steps >= g.steps ? t : null;
  }
  return null;
}

/** 読むのに要る時間（ミリ秒） @param {string} text */
export const readMs = (text) => 1700 + text.length * 95;

/** 目当ての段 step のヒント。k 回目（0から）。いまいる所・旗で言い方が変わる
 * @param {any} data @param {string|null} step @param {number} k @param {string} mapId @param {Record<string, any>} flags @returns {string|null} */
export function hintLine(data, step, k, mapId, flags) {
  const h = (data.hints || []).find((/** @type {any} */ x) => x.step === step); if (!h) return null;
  const l = h.lines[Math.min(k, h.lines.length - 1)]; if (typeof l === 'string') return l;
  return ((l.alt || []).find((/** @type {any} */ a) => (!a.map || new RegExp(a.map).test(mapId)) && (!a.flag || flags[a.flag])) || l).text;
}
