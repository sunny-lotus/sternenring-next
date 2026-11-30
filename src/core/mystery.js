// @ts-check
// 推理短編（2026-11-29 POLICY-MYSTERY-SAME-SCREEN「同じ画面でそれができるように」）：描画にも DOM にも依存しない（Node のテストで動く）。
// 事件の定義は data/mysteries.json。進み具合はぜんぶ冒険の記録の旗：
//   mys.<事件>.open（始まった）・mys.<事件>.clue.<手帳の項目>（見つけた）・mys.<事件>.q.<問い>（その問いに正しく答えた）・mys.<事件>.solved（解けた）・mys.<事件>.closed（結びまで見た）
// 画面を閉じても、読み直しても、調べたことと答えた所は残る。まちがえて答えても旗は何も変わらない（調査にもどるだけ。減点なし）。
// 問い（questions）は順に答える：1つ目に正しく答えると2つ目へ。まちがえた選択肢には、それぞれの言葉（wrong）がある。

/** @typedef {{ id: string, name: string, text: string, kind?: string }} Clue */
/** @typedef {{ id: string, label: string, ok?: boolean, wrong?: string }} Option */
/** @typedef {{ id: string, prompt: string, options: Option[] }} Question */
/** @typedef {{ id: string, title: string, question: string, clues: Clue[], questions: Question[], hints?: string[], images?: Record<string, string>, requiredClues?: string[], missing?: { lack: string[], have?: string[], say: string }[], generic?: string, ending: string, last?: { prompt: string, options: string[], closing: string } }} MysteryCase */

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
  if (/** @type {any} */ (c).answerWhenReady && s.found.length < s.total) return { ok: false, wrong: c.generic }; /* そろうまで答えられない事件（物語の推理）は、画面以外の入口でも、まちがいの言葉（まだ聞いていない話を含む）を返さない。汎用の言葉だけ（2026-12-01 シナリオ室 revision7） */
  const q = c.questions[s.step], o = q.options.find((x) => x.id === optionId);
  if (!o) return { ok: false };
  if (!o.ok) return { ok: false, wrong: o.wrong };
  const done = s.step === c.questions.length - 1;
  // 最後の問いに正しく答えても、事件の決め手（requiredClues）を手帳に集めていなければ解けない（2026-11-30 MYSTERY-LANTERN rev4「必要根拠の確認を処理側で」）。足りない物に合った言葉で調査へ（何も消えない）
  if (done && c.requiredClues) {
    const have = new Set(s.found.map((x) => x.id)), lack = c.requiredClues.filter((id) => !have.has(id));
    if (lack.length) { const m = (c.missing || []).find((r) => r.lack.every((id) => lack.includes(id)) && lack.every((id) => r.lack.includes(id)) && (r.have || []).every((id) => have.has(id))); return { ok: false, wrong: m ? m.say : c.generic }; }
  }
  return { ok: true, done, set: { ['mys.' + c.id + '.q.' + q.id]: true, ...(done ? { ['mys.' + c.id + '.solved']: true } : {}) } };
}

/**
 * 第1章の推理「エルゼはどこへ」の、前の版の途中の記録を今の版へ移す（2026-12-01 シナリオ室 STORY-CH1-STRUCTURE-NOTE revision7 の A・B・C）。
 * 推理の根拠の組直し（a9575ee）で、行き先（gate）はヘルガからルッツへ、盆（tray）は「拾った」から「オットーが確かめた」へ意味が変わった。
 * 解けていない記録だけ、今の版の印（r2.*）がない話を聞き直し・確かめ直しにする：
 *  A：ルッツの前の話を聞いた（行き先なし）→ ルッツをもう一度話せるように（merchant・gate を外す）
 *  B：盆を拾った（前の版は拾っただけで tray）→ tray を外し、オットーに確かめる会話へ
 *  C：ヘルガの前の話を聞いた（白い布・盾の話がない）→ ヘルガをもう一度話せるように（witness を外す。前の版で付いた gate も、ルッツの今の話がなければ外す）
 * 解けた・託された・章を終えた記録は何もしない。一度移したら印（mys.norn-elze.migrated2）を付け、読み直しても二度と外さない。旗を書きかえたら true
 * @param {Record<string, boolean>} flags
 */
export function migrateNornElze(flags) {
  const f = (/** @type {string} */ k) => !!flags[k], P = 'mys.norn-elze.';
  if (f(P + 'migrated2') || !f(P + 'open') || f(P + 'solved') || f('story.norn.chase') || f('story.norn.ended')) return false;
  const off = (/** @type {string} */ k) => { delete flags[k]; };
  if (f('story.norn.merchant') && !f(P + 'r2.merchant')) { off('story.norn.merchant'); off(P + 'clue.merchant'); off(P + 'clue.gate'); }
  if (f('story.norn.witness') && !f(P + 'r2.witness')) { off('story.norn.witness'); off(P + 'clue.witness'); if (!f(P + 'r2.merchant')) off(P + 'clue.gate'); }
  if (f(P + 'clue.tray') && !f(P + 'r2.tray')) off(P + 'clue.tray');
  flags[P + 'migrated2'] = true;
  return true;
}
