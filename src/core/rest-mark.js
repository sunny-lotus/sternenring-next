// @ts-check
// 「ここでひと休み」のしるし（2026-12-31 改善案C7・C6、サニー「全部おすすめで」）：
// 1章を15〜20分の区切りに分ける。話の量は変えず、段が済んだ所で「しおりをはさみました」と知らせる（記録は今までどおり自動）
/** 森へ出る前（西門へ行くと決めた時）・男に追いつく前（道をふさぐ魔獣を退けた時） */
export const REST_FLAGS = ['story.norn.chase', 'story.erde.fought'];
/**
 * 新しく立った旗のうち、ひと休みの所を1つ返す（始めた時にもう立っていた旗では出さない）
 * @param {Set<string>} seen もう知らせた旗。ここで書き足す @param {Record<string, any>} flags @returns {string|null}
 */
export function restDue(seen, flags) {
  const due = REST_FLAGS.filter((k) => flags[k] && !seen.has(k)); for (const k of due) seen.add(k);
  return due.at(-1) || null;
}
