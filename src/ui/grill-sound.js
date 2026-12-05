// @ts-check
// 焼き台の音（屋台の手伝いで使う）。もとは古い焼き台ゲーム（src/ui/kushiyaki.js）にあった物を、そのゲームを消すときにここへ移した（2026-12-05 743-7）。

/** 串を焼き台に置く「じゅっ」の強弱3種（2026-12-05 音楽室。サニー「そういうSEも豊富に」）。毎回どれかを選ぶ */
export const GRILL_PUTS = ['sfx.mini.grill.put-weak', 'sfx.mini.grill.put-medium', 'sfx.mini.grill.put-strong'];
export const grillPut = (/** @type {() => number} */ rnd = Math.random) => GRILL_PUTS[Math.min(2, Math.floor(rnd() * 3))];

/**
 * 焼く音のくり返し：鳴らせたときだけ「鳴っている」にする（まだ音を読みかけで鳴らせなかったら、次のコマでまた試す。
 * 2026-12-01 音楽室の確認 revision4：前は先に印を付けたので、読めたあとも鳴らなかった）。閉じたら試すコマが止まるので、あとから鳴りだすことはない
 * @param {any} sound @param {() => string} loopId
 */
export function makeSizzle(sound, loopId) {
  let sizzling = false;
  return (/** @type {boolean} */ on) => {
    if (on === sizzling) return;
    try {
      if (on) sizzling = !!sound?.play(loopId(), 0, { loop: true });
      else { sizzling = false; sound?.stop?.('sfx.mini.grill.loop'); sound?.stop?.('sfx.mini.grill.loop.b'); }
    } catch { /* 鳴らせなくても遊べる */ }
  };
}
