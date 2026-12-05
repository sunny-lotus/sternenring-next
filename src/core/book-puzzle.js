// @ts-check
// 本の謎（2026-11-30 BOOK-PUZZLE-PRODUCTION）：本を開いて、ページの場面の人物・物に触れて解く。描画にも DOM にも依存しない（Node のテストで動く）。
// 進み具合は冒険の記録の旗：book.<本>.heard.<証言>（話を聞いた）・book.<本>.solved（解けた）・skill.<技>（試作の本の中の習得。一度だけ）
// 正しい物を選んでも、必要な話がそろっていなければ解けない（作例の決まり）。まちがえても旗は変わらない（減点なし）。

/** @typedef {{ field: string, value: any, label: string }} Trait */
/** @typedef {{ id: string, who: string, text: string, clue: string }} Witness */
/** @typedef {{ id: string, title: string, witnesses: Witness[], traits: Record<string, Trait>, objects: any[], answer: { target: string, requiredClues: string[], mode?: string }, wrong: string, needMore: string, hints: string[], skill: { id: string, name: string, learning: string } }} Book */

/**
 * @param {Book} b
 * @param {Record<string, boolean>} flags
 */
export function bookState(b, flags) {
  const heard = b.witnesses.filter((w) => flags['book.' + b.id + '.heard.' + w.id]);
  return { heard, clues: heard.map((w) => w.clue), solved: !!flags['book.' + b.id + '.solved'], learned: !!(b.skill && flags['skill.' + b.skill.id]) }; // 物語の本（story）は技を覚えない
}

/**
 * その物が、手掛かり（特徴）に合うか
 * @param {Book} b @param {any} obj @param {string} clue
 */
export function fits(b, obj, clue) { const t = b.traits[clue]; return !!t && obj[t.field] === t.value; }

/**
 * その物が、答えの決まりに合うか。ふつうは手掛かりの全部に合う物。
 * mode "oneWrong"（2026-11-30 追加3冊の新作2「窓辺の猫の見張り帳」：一人だけ思いちがい）は、手掛かりのちょうど一つだけに合わず、ほかの全部に合う物
 * @param {Book} b @param {any} obj
 */
export function matchesAnswer(b, obj) {
  const miss = b.answer.requiredClues.filter((c) => b.traits[c] && !fits(b, obj, c)).length; // 特徴を持たない手掛かり（物語の本の盆：聞くことだけが要る）は、物の見分けに使わない
  return b.answer.mode === 'oneWrong' ? miss === 1 : miss === 0;
}

/**
 * 物を選んで答える
 * @param {Book} b
 * @param {Record<string, boolean>} flags
 * @param {string} objectId
 * @returns {{ ok: boolean, say?: string, set?: Record<string, boolean>, guessed?: boolean }}
 */
export function choose(b, flags, objectId) {
  const s = bookState(b, flags);
  const all = b.answer.requiredClues.every((c) => s.clues.includes(c));
  /* 物語の本（story）：正しい物なら、話がそろっていなくても通す（2026-12-01 サニー「当てずっぽうでできるのに、システム的にできないの違和感」）。
     そろっていなかった時は guessed の印（「当たり」。聞いていなかった話は、ふりかえりであとから出る）。まちがいで話が足りない時は、話を聞くよう すすめる */
  /* まだ聞いていない人の名前だけを言う（needMoreWho に {who} がある本。2026-12-02：ヘルガの話を聞いたあとも「ルッツとヘルガの話を…」と出ていた） */
  const heardIds = new Set(s.heard.map((/** @type {any} */ w) => w.id)), left = b.witnesses.filter((/** @type {any} */ w) => !heardIds.has(w.id)).map((/** @type {any} */ w) => w.tag || w.who);
  const more = /** @type {any} */ (b).needMoreWho && left.length ? /** @type {any} */ (b).needMoreWho.replace('{who}', left.join('と')) : b.needMore;
  if (objectId !== b.answer.target) return { ok: false, say: b.story && !all ? more : b.wrong };
  if (!all && b.story) return { ok: true, guessed: true, set: { ['book.' + b.id + '.solved']: true, ['book.' + b.id + '.guessed']: true } };
  if (!all) return { ok: false, say: more };
  return { ok: true, set: { ['book.' + b.id + '.solved']: true, ...(s.learned || !b.skill ? {} : { ['skill.' + b.skill.id]: true }) } }; // 技は一度だけ
}

/**
 * 正解がひとつに決まっているか（作例の決まり「正解が一意」をデータで確かめる）
 * @param {Book} b
 */
export function uniqueAnswer(b) {
  const ok = b.objects.filter((o) => matchesAnswer(b, o));
  return ok.length === 1 && ok[0].id === b.answer.target;
}

/** 推理の点（2026-12-05 サニー「ミニゲーム系はみんなスコア的なものが欲しい」キュー768）：1000点から、ヒント1つで120・まちがい1回で150・話がそろう前の当たりで250を引く（100点より下にはしない）
 * @param {{ hints: number, misses: number, guessed?: boolean }} r */
export function mysteryScore({ hints, misses, guessed }) {
  const score = Math.max(100, 1000 - 120 * Math.max(0, hints) - 150 * Math.max(0, misses) - (guessed ? 250 : 0));
  return { score, rank: score >= 900 ? '名探偵' : score >= 600 ? '腕利き' : '見習い', tier: score >= 900 ? 3 : score >= 600 ? 2 : 1 };
}

/* 地図に出来事を置く本（map。第1章 v07 CH1-03E「地図と出来事の推理本」2026-12-06）：
   人の話を聞くと出来事の札が手に入り、札を地図の場所に置いて「答える」。包みは持ち主に見せて確かめる（shown）。
   旗：book.<本>.heard.<人>（話を聞いた）・book.<本>.shown（包みを確かめた）・book.<本>.solved。置いた場所は旗にしない（その場の並べ方） */
/** 手に入った札（話を聞いた人の札だけ） @param {any} b @param {Record<string, boolean>} flags */
export function mapCards(b, flags) { return (b.map?.cards || []).filter((/** @type {any} */ c) => flags['book.' + b.id + '.heard.' + c.from]); }
/** 札を地図に置いて答える。足りない話・確かめていない物があるうちは正解にしない（台本 v07：「未取得の証言や包みの同定を終えるまで、正解扱いにしない」）
 * @param {any} b @param {Record<string, boolean>} flags @param {Record<string, string>} placed 札の id → 場所の id
 * @returns {{ ok: boolean, say?: string, set?: Record<string, boolean>, why?: 'more'|'wrong' }} */
export function mapAnswer(b, flags, placed) {
  const M = b.map, all = b.witnesses.every((/** @type {any} */ w) => flags['book.' + b.id + '.heard.' + w.id]) && (!M.item || flags['book.' + b.id + '.shown']);
  const right = M.cards.every((/** @type {any} */ c) => placed[c.id] === c.at);
  if (!all) return { ok: false, why: 'more', say: M.needMore };
  if (!right) return { ok: false, why: 'wrong', say: M.wrong };
  return { ok: true, set: { ['book.' + b.id + '.solved']: true } };
}
/** 地図の本のヒント：まだの事に合わせて選ぶ（見つけていない人 → 確かめていない物 → 置き方） @param {any} b @param {Record<string, boolean>} flags */
export function mapHint(b, flags) {
  const M = b.map, H = M.hints;
  if (b.witnesses.some((/** @type {any} */ w) => w.hidden && !flags['book.' + b.id + '.heard.' + w.id])) return H.hidden;
  if (M.item && flags['book.' + b.id + '.heard.' + M.item.from] && !flags['book.' + b.id + '.shown']) return H.item;
  if (b.witnesses.some((/** @type {any} */ w) => !flags['book.' + b.id + '.heard.' + w.id])) return H.talk;
  return H.place;
}
