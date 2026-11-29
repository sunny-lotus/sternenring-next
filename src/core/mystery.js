// @ts-check
// 推理短編（2026-11-29 POLICY-MYSTERY-SAME-SCREEN「同じ画面でそれができるように」）：描画にも DOM にも依存しない（Node のテストで動く）。
// 事件の定義は data/mysteries.json。進み具合はぜんぶ冒険の記録の旗（mys.<事件>.open・mys.<事件>.clue.<手掛かり>・mys.<事件>.solved）なので、
// 画面を閉じても、読み直しても、調べたことは残る。まちがえて答えても旗は何も消えない（調査にもどるだけ）。

/** @typedef {{ id: string, name: string, text: string }} Clue */
/** @typedef {{ id: string, title: string, question: string, people: {id: string, name: string}[], clues: Clue[], answer: { person: string, clues: string[] }, wrong: string, right: string }} MysteryCase */

/**
 * 事件のいまの様子
 * @param {MysteryCase} c
 * @param {Record<string, boolean>} flags
 */
export function caseState(c, flags) {
  const f = (/** @type {string} */ k) => !!flags['mys.' + c.id + '.' + k];
  return { open: f('open'), solved: f('solved'), found: c.clues.filter((x) => f('clue.' + x.id)), total: c.clues.length };
}

/**
 * 調べている途中の事件（始まっていて、まだ解けていない）
 * @param {MysteryCase[]} cases
 * @param {Record<string, boolean>} flags
 */
export function activeCases(cases, flags) {
  return cases.filter((c) => { const s = caseState(c, flags); return s.open && !s.solved; });
}

/**
 * 答え合わせ：人物と、その根拠の手掛かりの組み合わせがぴったり合えば正解。
 * 見つけていない手掛かりは選べない（選んでいても数えない）
 * @param {MysteryCase} c
 * @param {Record<string, boolean>} flags
 * @param {string} person
 * @param {string[]} clueIds
 */
export function judge(c, flags, person, clueIds) {
  const found = new Set(caseState(c, flags).found.map((x) => x.id));
  const picked = [...new Set(clueIds)].filter((id) => found.has(id)), need = c.answer.clues;
  return person === c.answer.person && picked.length === need.length && need.every((id) => picked.includes(id));
}
