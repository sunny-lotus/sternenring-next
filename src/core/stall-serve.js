// @ts-check
// 屋台の手伝い（物語用。2026-12-02 orders/DEV-CH1-OPENING-STALL-20261202。相談稿 scenario/第1章_導入と屋台ミニゲーム_相談記録_20261202.md の「最後に合意した内容」）。
// お客さんの注文どおりに、串焼きの本数と味をそろえて渡す：注文を出したまま → 焼けた串を取る → 一本ずつタレ／塩 → 持ち手に紙を巻く → エルゼへ渡す → エルゼが並んだ順に先頭の客へ。
// 役割（2026-12-02 作者「つつむのがナハトわたすのはエルゼ」。scenario/屋台の味付けと終了接続_文差分_v01）：取る・味・紙巻き＝ナハト（遊ぶ人）、客への受け渡し＝エルゼ。
// 決まりだけ（描画しない）。画面は src/ui/yatai.js。時間切れなし・固定6注文・最初の3注文は手順の見本を兼ねる（本室の内部試作用の仮値。作者確定ではない）。

/** @typedef {'sauce'|'salt'} Flavor */
/** @typedef {{ sauce: number, salt: number }} Order */
/** @typedef {{ flavor: Flavor|null }} Skewer */

export const FLAVOR_NAME = /** @type {Record<Flavor, string>} */ ({ sauce: 'タレ', salt: '塩' });
/** 手元に持てる本数（注文はいちばん多くて3本。取りすぎても戻せる） */
export const HAND_MAX = 5;
/** 物語の6注文（仮値）。はじめは一つの味、後半はタレと塩が混ざる。最初の3つは見本（手順の案内つき） */
export const STORY_ORDERS = /** @type {Order[]} */ ([
  { sauce: 0, salt: 1 }, { sauce: 1, salt: 0 }, { sauce: 0, salt: 2 },
  { sauce: 1, salt: 1 }, { sauce: 2, salt: 1 }, { sauce: 1, salt: 2 },
]);
export const GUIDED = 3;
/** 見本の間のエルゼの言葉（シナリオ室 2026-12-02） */
export const TUTOR = ['注文の本数を取って、タレか塩を付けてね。', '持ち手に紙を巻いたら、私に渡して。お客さんには私が渡すから。'];
/** はじめの客の声（シナリオ室 2026-12-02「塩を一本、お願い」） */
export const FIRST_CALL = '塩を一本、お願い';

/** 注文の読み方（「タレ二本、塩一本」の形） @param {Order} o */
export function orderText(o) {
  const K = ['', '一', '二', '三', '四', '五'];
  return [o.sauce ? 'タレ' + K[o.sauce] + '本' : '', o.salt ? '塩' + K[o.salt] + '本' : ''].filter(Boolean).join('、');
}
/** @param {Order} o */
export const orderTotal = (o) => o.sauce + o.salt;

/** @param {Order[]} [orders] */
export function newStall(orders = STORY_ORDERS) {
  return { orders: orders.map((o) => ({ ...o })), at: 0, hand: /** @type {Skewer[]} */ ([]), sel: -1, wrapped: false, done: false, served: 0, mistakes: 0, msg: '' };
}
/** @typedef {ReturnType<typeof newStall>} Stall */

/** いまの先頭の客の注文 @param {Stall} s */
export const front = (s) => s.orders[s.at] || null;

/** 手元の数え（味ごと、まだ味の無い本数） @param {Stall} s */
export function handCount(s) {
  const c = { sauce: 0, salt: 0, plain: 0, total: s.hand.length };
  for (const k of s.hand) { if (k.flavor) c[k.flavor]++; else c.plain++; }
  return c;
}

/** 焼けた串を一本取る（オットーが焼いておいた分。味はまだ） @param {Stall} s */
export function take(s) {
  if (s.done || s.wrapped) return fail(s, s.wrapped ? '紙を巻いた串は、もう渡すだけ' : '');
  if (s.hand.length >= HAND_MAX) return fail(s, '手元がいっぱい。多い分は「戻す」で台へ');
  s.hand.push({ flavor: null }); s.sel = s.hand.length - 1; s.msg = ''; return true;
}
/** 手元の一本を選ぶ @param {Stall} s @param {number} i */
export function select(s, i) { if (i < 0 || i >= s.hand.length) return false; s.sel = i; s.msg = ''; return true; }

/** 選んだ一本にタレ／塩（もう味があれば付けかえ＝訂正）。選んでいなければ、味のまだ無い最初の一本へ @param {Stall} s @param {Flavor} f */
export function flavor(s, f) {
  if (s.done || s.wrapped) return fail(s, s.wrapped ? '紙を巻いた串は、もう渡すだけ' : '');
  if (!s.hand.length) return fail(s, 'まず串を取る');
  let i = s.sel >= 0 && s.sel < s.hand.length ? s.sel : s.hand.findIndex((k) => !k.flavor);
  if (i < 0) i = s.hand.length - 1;
  s.hand[i].flavor = f; s.msg = '';
  const next = s.hand.findIndex((k) => !k.flavor); s.sel = next >= 0 ? next : i; /* 味を付けたら、次の味のまだ無い串へ */
  return true;
}
/** 選んだ一本を台へ戻す（取りすぎ・味のまちがいの訂正） @param {Stall} s */
export function putBack(s) {
  if (s.done || s.wrapped) return fail(s, s.wrapped ? '紙を巻いた串は、もう渡すだけ' : '');
  if (!s.hand.length) return false;
  const i = s.sel >= 0 && s.sel < s.hand.length ? s.sel : s.hand.length - 1;
  s.hand.splice(i, 1); s.sel = Math.min(i, s.hand.length - 1); s.msg = ''; return true;
}

/** 手元が先頭の注文と合っているか。合わなければ、正す理由（短く） @param {Stall} s @returns {string} 空なら合っている */
export function whyNot(s) {
  const o = front(s); if (!o) return '';
  const c = handCount(s), want = orderTotal(o);
  if (c.total < want) return `本数が足りない（あと${want - c.total}本）`;
  if (c.total > want) return `本数が多い（${c.total - want}本「戻す」）`;
  if (c.plain) return `味がまだの串がある（${c.plain}本）`;
  if (c.sauce !== o.sauce) return c.sauce > o.sauce ? `タレが多い（注文は${orderText(o)}）` : `タレが足りない（注文は${orderText(o)}）`;
  return '';
}

/** 持ち手に紙を巻く（ナハト。手元が注文どおりの時だけ） @param {Stall} s */
export function wrap(s) {
  if (s.done) return false;
  if (s.wrapped) return true;
  const w = whyNot(s); if (w) { s.mistakes++; return fail(s, w); }
  s.wrapped = true; s.sel = -1; s.msg = ''; return true;
}
/** エルゼへ渡す → エルゼが先頭の客へ（紙を巻いた後だけ。先頭のほかへは渡らない） @param {Stall} s */
export function serve(s) {
  if (s.done) return false;
  if (!s.wrapped) { const w = whyNot(s); s.mistakes++; return fail(s, w || 'まず持ち手に紙を巻く'); }
  s.at++; s.served++; s.hand = []; s.sel = -1; s.wrapped = false; s.msg = '';
  if (s.at >= s.orders.length) s.done = true;
  return true;
}

/** 見本の間（最初の3注文）の、エルゼの案内（いまの手元から、次にすることを一つ） @param {Stall} s */
export function guide(s) {
  if (s.done || s.at >= GUIDED) return '';
  const o = front(s); if (!o) return '';
  const c = handCount(s), want = orderTotal(o);
  /* 言葉はシナリオ室（2026-12-02 文差分 v01 の初回案内2文）。取る・味の間は1文目、そろったら2文目 */
  if (s.wrapped || (c.total === want && !c.plain && !whyNot(s))) return TUTOR[1];
  if (c.total > want) return TUTOR[0] + '（多い分は「戻す」）';
  if (c.total === want && !c.plain && whyNot(s)) return TUTOR[0] + '（味がちがう串を選んで、付けなおす）';
  return TUTOR[0];
}

/** @param {Stall} s @param {string} m */
function fail(s, m) { if (m) s.msg = m; return false; }
