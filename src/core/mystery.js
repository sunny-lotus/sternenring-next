// @ts-check
// 推理短編（2026-11-29 POLICY-MYSTERY-SAME-SCREEN「同じ画面でそれができるように」）：描画にも DOM にも依存しない（Node のテストで動く）。
// 事件の定義は data/mysteries.json。進み具合はぜんぶ冒険の記録の旗：
//   mys.<事件>.open（始まった）・mys.<事件>.clue.<手帳の項目>（見つけた）・mys.<事件>.q.<問い>（その問いに正しく答えた）・mys.<事件>.solved（解けた）・mys.<事件>.closed（結びまで見た）
// 画面を閉じても、読み直しても、調べたことと答えた所は残る。まちがえて答えても旗は何も変わらない（調査にもどるだけ。減点なし）。
// 問い（questions）は順に答える：1つ目に正しく答えると2つ目へ。まちがえた選択肢には、それぞれの言葉（wrong）がある。

/** @typedef {{ id: string, name: string, text: string, kind?: string }} Clue */
/** @typedef {{ id: string, label: string, ok?: boolean, wrong?: string }} Option */
/** @typedef {{ id: string, prompt: string, options: Option[] }} Question */
/** @typedef {{ id: string, title: string, question: string, clues: Clue[], questions: Question[], hints?: string[], images?: Record<string, string>, ending: string, last?: { prompt: string, options: string[], closing: string } }} MysteryCase */

/**
 * 事件のいまの様子
 * @param {MysteryCase} c
 * @param {Record<string, boolean>} flags
 */
export function caseState(c, flags) {
  const f = (/** @type {string} */ k) => !!flags['mys.' + c.id + '.' + k];
  const step = c.questions.findIndex((q) => !f('q.' + q.id)); // いま答える問い（みな答えたら -1）
  return { open: f('open'), solved: f('solved'), closed: f('closed'), found: c.clues.filter((x) => f('clue.' + x.id)), total: c.clues.length, step };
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
 * 解けて、結びの選択がまだの事件（結末の言葉のあとに出す）
 * @param {MysteryCase[]} cases
 * @param {Record<string, boolean>} flags
 */
export function pendingLast(cases, flags) {
  return cases.filter((c) => { const s = caseState(c, flags); return s.solved && !s.closed && !!c.last; });
}

/**
 * いまの問いに答える。正しければ、その問いの旗（と、最後の問いなら solved）を返す。まちがいなら、その選択肢の言葉を返す（旗は変えない）
 * @param {MysteryCase} c
 * @param {Record<string, boolean>} flags
 * @param {string} optionId
 * @returns {{ ok: boolean, wrong?: string, set?: Record<string, boolean>, done?: boolean }}
 */
export function answer(c, flags, optionId) {
  const s = caseState(c, flags); if (s.step < 0) return { ok: false };
  const q = c.questions[s.step], o = q.options.find((x) => x.id === optionId);
  if (!o) return { ok: false };
  if (!o.ok) return { ok: false, wrong: o.wrong };
  const done = s.step === c.questions.length - 1;
  return { ok: true, done, set: { ['mys.' + c.id + '.q.' + q.id]: true, ...(done ? { ['mys.' + c.id + '.solved']: true } : {}) } };
}
