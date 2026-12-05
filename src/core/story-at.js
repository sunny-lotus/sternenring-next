// 物語の時を決める（開発者メニューの「物語」・?story=）。第1章の区切りの旗だけでなく、その区切りより後で立つ旗も消す。
// 2026-12-02 サニー「物語の初めに戻っても、オットーが俺が行くっていってる」：前は区切りの旗（story.norn.<区切り>）だけ戻していて、
// 謎を解いた旗（mys.norn-elze.solved）が残り、屋台のオットーが追跡の場面（story.norn.6c-7）を話していた。

export const STORY_STEPS = ['meal', 'alarm', 'saved', 'asked', 'witness', 'cloth', 'chase', 'ended'];
/** 開発者メニューの札と同じ呼び名（読み直した後の知らせに使う） */
export const STORY_LABELS = { before: 'はじめ（物語の前）', meal: '食事のあと', alarm: '騒ぎ', saved: '助けたあと', asked: '話を聞く', witness: '目撃を聞いた', cloth: '布を見つけた', solved: '謎を解いた', chase: '追いかける', road: '森の道', trace: '跡を見つけた', fought: '敵を退けた', caught: '追いついた', ended: '終わったあと' };
/** 西の森の途中（追いかける と 終わったあと のあいだ）。ERDE_DONE をどこまで立てるか（2026-12-02 確かめ用：森の場面を、町から歩かずに見られるように） */
export const ERDE_POINTS = { road: 1, trace: 2, fought: 4, caught: 5 }; /* v07（2026-12-06）：ブックヌックに入って（deep）から、通せんぼの魔獣と戦う（fought） */

/** 区切りより後で立つ旗と、その旗が立つ区切り（その区切りより前に戻したら消す）。
 *  data の set から決めた（同じ set に区切りの旗があればその区切り、無ければ「立つ条件の区切り」の次）。tests/story-at.test.mjs が data と食い違わないか見る（2026-12-02） */
export const FLAG_STEP = {
  'mys.norn-elze.open': 'asked', 'mys.norn-elze.clue.p1': 'asked', // 話を聞いて謎が始まる
  'book.norn-elze.heard.w1': 'witness', 'book.norn-elze.heard.w2': 'witness', 'mys.norn-elze.clue.witness': 'witness', 'mys.norn-elze.r2.witness': 'witness', // 聞き込み（目撃）
  'mys.norn-elze.clue.gate': 'witness', 'mys.norn-elze.clue.merchant': 'witness', 'mys.norn-elze.r2.merchant': 'witness', 'story.norn.merchant': 'witness', // 聞き込み（商人・門）
  'book.norn-elze.heard.w3': 'cloth', 'mys.norn-elze.clue.tray': 'cloth', 'mys.norn-elze.r2.tray': 'cloth', // 布・包み
  'story.norn.gate': 'ended', // 追いかけた後の門
};
/** 「終わったあと」に飛ぶ時にそろえる、西の森（エルデ）の旗。そろえないと、手記の目当てが「西門を出て、森の道で跡を追う」のままだった（2026-12-02） */
const ERDE_DONE = ['story.erde.road', 'story.erde.trace', 'story.erde.deep', 'story.erde.fought', 'story.erde.caught', 'story.erde.won'];
/** data の set に無い旗（謎の画面・手帳・戦いが立てる）は、名前の形で */
const LATER = [
  { before: 'asked', re: /^(mys\.norn-elze\.(?!migrated)|book\.norn-elze\.)/ }, // 謎の旗の残り（「話を聞く」より前には無い）
  { before: 'chase', re: /^mys\.norn-elze\.(q\.|solved$|closed$)/ }, // 謎が解けた・答えた問い（追跡より前には無い）
  { before: 'ended', re: /^story\.erde\./ }, // 西の道・エルデ（終わりより前には無い）
];

/** いまの物語の時：立っているいちばん後の区切り（無ければ 'before'）。開発者メニューの「物語の時」で、いまの所に印をつける（2026-12-02） */
export function storyNow(/** @type {Record<string, any>} */ flags) {
  let at = 'before'; STORY_STEPS.forEach((s) => { if (flags['story.norn.' + s]) at = s; });
  if (at === 'cloth' && flags['mys.norn-elze.solved']) return 'solved';
  if (at === 'chase') { let e = 'chase'; for (const [p, n] of Object.entries(ERDE_POINTS)) if (flags[ERDE_DONE[n - 1]]) e = p; return e; }
  return at;
}

/**
 * @param {Record<string, any>} flags 冒険の記録の旗（書きかえる）
 * @param {string} at 'before'・STORY_STEPS のどれか・'solved'（布の後、追跡の前）
 * @returns {boolean} 決められたら true
 */
export function setStoryAt(flags, at) {
  if (at in ERDE_POINTS) { setStoryAt(flags, 'chase'); ERDE_DONE.slice(0, /** @type {any} */ (ERDE_POINTS)[at]).forEach((f) => { flags[f] = true; }); return true; }
  if (at === 'solved') { // 「謎を解いた」：布を見つけたところまでの手掛かりをみなそろえ、謎を解いた（オットーに話すと追跡が始まる所。2026-12-02 確かめ用）
    setStoryAt(flags, 'cloth');
    flags['mys.norn-elze.solved'] = true; return true;
  }
  const k = at === 'before' ? -1 : STORY_STEPS.indexOf(at);
  if (k < -1 || (k === -1 && at !== 'before')) return false;
  STORY_STEPS.forEach((s, i) => { if (i <= k) flags['story.norn.' + s] = true; else delete flags['story.norn.' + s]; });
  for (const l of LATER) if (k < STORY_STEPS.indexOf(l.before)) for (const f of Object.keys(flags)) if (l.re.test(f)) delete flags[f];
  for (const [f, st] of Object.entries(FLAG_STEP)) if (k < STORY_STEPS.indexOf(st)) delete flags[f]; else flags[f] = true; // その時までに立つ旗はそろえる（先へ飛んだ時、手記が「1／3」のままにならないように）
  if (at === 'ended') for (const f of ERDE_DONE) flags[f] = true;
  return true;
}
