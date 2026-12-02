// 物語の時を決める（開発者メニューの「物語」・?story=）。第1章の区切りの旗だけでなく、その区切りより後で立つ旗も消す。
// 2026-12-02 サニー「物語の初めに戻っても、オットーが俺が行くっていってる」：前は区切りの旗（story.norn.<区切り>）だけ戻していて、
// 謎を解いた旗（mys.norn-elze.solved）が残り、屋台のオットーが追跡の場面（story.norn.6c-7）を話していた。

export const STORY_STEPS = ['meal', 'alarm', 'saved', 'asked', 'witness', 'cloth', 'chase', 'ended'];
/** 開発者メニューの札と同じ呼び名（読み直した後の知らせに使う） */
export const STORY_LABELS = { before: 'はじめ（物語の前）', meal: '食事のあと', alarm: '騒ぎ', saved: '助けたあと', asked: '話を聞く', witness: '目撃を聞いた', cloth: '布を見つけた', chase: '追いかける', ended: '終わったあと' };

/** 区切りより後で立つ旗（どの場面で立つかは data の set から。区切りの番号より前に戻したら消す） */
const LATER = [
  { before: 'asked', re: /^(mys\.norn-elze\.(?!migrated)|book\.norn-elze\.|story\.norn\.merchant$)/ }, // 謎の始まり・聞き込み・手掛かり（「聞いた」より前には無い）
  { before: 'chase', re: /^(mys\.norn-elze\.(q\.|solved$|closed$)|story\.norn\.gate$)/ }, // 謎が解けた・答えた問い・門（追跡より前には無い）
  { before: 'ended', re: /^story\.erde\./ }, // 西の道・エルデ（終わりより前には無い）
];

/** いまの物語の時：立っているいちばん後の区切り（無ければ 'before'）。開発者メニューの「物語の時」で、いまの所に印をつける（2026-12-02） */
export function storyNow(/** @type {Record<string, any>} */ flags) {
  let at = 'before'; STORY_STEPS.forEach((s) => { if (flags['story.norn.' + s]) at = s; }); return at;
}

/**
 * @param {Record<string, any>} flags 冒険の記録の旗（書きかえる）
 * @param {string} at 'before' か STORY_STEPS のどれか
 * @returns {boolean} 決められたら true
 */
export function setStoryAt(flags, at) {
  const k = at === 'before' ? -1 : STORY_STEPS.indexOf(at);
  if (k < -1 || (k === -1 && at !== 'before')) return false;
  STORY_STEPS.forEach((s, i) => { if (i <= k) flags['story.norn.' + s] = true; else delete flags['story.norn.' + s]; });
  for (const l of LATER) if (k < STORY_STEPS.indexOf(l.before)) for (const f of Object.keys(flags)) if (l.re.test(f)) delete flags[f];
  return true;
}
