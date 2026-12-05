// @ts-check
// 屋台の手伝い（物語用）。決まりだけ（描画しない）。画面は src/ui/yatai.js。
// 2026-12-05 サニーの遊び方に作り直し：
//   ・お客さんは3人まで並び、どの人に渡すかを選べる
//   ・豚と鳥の串は、時間がたつと焼き台にたまっていく（ストック）
//   ・3人の注文を見る → ストックを見る → 作れるものを考えて、豚か鳥を取る → 塩かタレを付ける → エルゼに渡す（エルゼがその人へ）
//   ・紙を巻く手順は無くした（サニー「包む動作はいらない」）
// 時間切れなし。最初の1人は手順の見本（1人だけ並び、エルゼが次の手を案内）。注文の中身は仮の値（作者確定ではない）。
// 前の決まり（6人に順番どおり・紙を巻く）は 2026-12-02 DEV-CH1-OPENING-STALL-20261202 のもの。今回で置きかえた。

/** @typedef {'sauce'|'salt'} Flavor */
/** @typedef {'pork'|'chicken'} Meat */
/** @typedef {{ meat: Meat, flavor: Flavor }} Item */
/** @typedef {Item[]} Order */
/** @typedef {{ meat: Meat, flavor: Flavor|null }} Skewer */

export const FLAVOR_NAME = /** @type {Record<Flavor, string>} */ ({ sauce: 'タレ', salt: '塩' });
export const MEAT_NAME = /** @type {Record<Meat, string>} */ ({ pork: '豚', chicken: '鳥' });
export const MEATS = /** @type {Meat[]} */ (['pork', 'chicken']);
/** 手元に持てる本数（注文はいちばん多くて3本） */
export const HAND_MAX = 4;
/** 並べる人数 */
export const SEATS = 3;
/** 焼き台にためておける本数（豚・鳥それぞれ） */
export const STOCK_MAX = 4;
/** 串が1本焼けるまで（ミリ秒）。豚と鳥がかわりばんこに焼ける */
export const REFILL_MS = 3500;
/** 最初の焼き台 */
export const START_STOCK = /** @type {Record<Meat, number>} */ ({ pork: 2, chicken: 1 });
/** 最初の何人が手順の見本か（その間は1人だけ並ぶ） */
export const GUIDED = 1;

const it = (/** @type {Meat} */ meat, /** @type {Flavor} */ flavor) => ({ meat, flavor });
/** 物語の6注文（仮値）。はじめは1本、後半は豚と鳥・タレと塩が混ざる */
export const STORY_ORDERS = /** @type {Order[]} */ ([
  [it('pork', 'salt')],
  [it('chicken', 'sauce')],
  [it('pork', 'sauce'), it('pork', 'salt')],
  [it('chicken', 'salt')],
  [it('pork', 'sauce'), it('chicken', 'sauce')],
  [it('chicken', 'salt'), it('pork', 'salt'), it('pork', 'sauce')],
]);
/** 見本の間のエルゼの言葉（シナリオ室 2026-12-02 の初回案内。2文目は「持ち手に紙を巻いたら、」を外した） */
export const TUTOR = ['注文の本数を取って、タレか塩を付けてね。', '私に渡して。お客さんには私が渡すから。'];
/** はじめの客の声（シナリオ室 2026-12-02「塩を一本、お願い」） */
export const FIRST_CALL = '塩を一本、お願い';

const K = ['', '一', '二', '三', '四', '五'];
/** 注文の読み方（「豚のタレ一本、鳥の塩二本」の形） @param {Order} o */
export function orderText(o) {
  /** @type {Map<string, number>} */ const m = new Map();
  for (const x of o) m.set(x.meat + ':' + x.flavor, (m.get(x.meat + ':' + x.flavor) || 0) + 1);
  return [...m].map(([k, n]) => { const [meat, fl] = k.split(':'); return MEAT_NAME[/** @type {Meat} */ (meat)] + 'の' + FLAVOR_NAME[/** @type {Flavor} */ (fl)] + K[n] + '本'; }).join('、');
}

/* 点数（2026-12-05 サニー「ミニゲーム系はみんなスコア的なものが欲しい」。数は Claude の仮）：
   渡した串1本 100点 ＋ 早く渡せた分（席に着いてから0秒で150点、1秒ごとに10点へる）− まちがえて渡そうとした1回 30点 */
export const PTS_PER_STICK = 100, SPEED_MAX = 150, SPEED_STEP = 10, MISS_PTS = 30;
/** 格（いちばんの点で決める。結果の頁・ミニゲーム帳のはんこ） */
export const RANKS = /** @type {[number, string][]} */ ([[1500, '屋台の名人'], [900, '一人前'], [0, '見習い']]);
/** @param {number} score */
export const stallRank = (score) => (RANKS.find(([n]) => score >= n) || RANKS[RANKS.length - 1])[1];
/** @param {number} score 1〜3 */
export const stallTier = (score) => (score >= RANKS[0][0] ? 3 : score >= RANKS[1][0] ? 2 : 1);

/** @param {Order[]} [orders] */
export function newStall(orders = STORY_ORDERS) {
  const s = {
    orders: orders.map((o) => o.map((x) => ({ ...x }))),
    /** 並んでいる人（注文の番号。空いている席は -1） */ seats: /** @type {number[]} */ ([]),
    next: 0, stock: { ...START_STOCK }, refill: 0, turn: /** @type {Meat} */ ('chicken'),
    hand: /** @type {Skewer[]} */ ([]), sel: -1, done: false, served: 0, mistakes: 0, msg: '',
    time: 0, score: 0, /** 席に着いた時刻（注文の番号ごと） */ arrived: /** @type {Record<number, number>} */ ({}), /** さっき渡した人の点（画面の「+180」） */ gain: /** @type {{ stick: number, speed: number }|null} */ (null),
  };
  fillSeats(s);
  return s;
}
/** @typedef {ReturnType<typeof newStall>} Stall */

/** 空いた席に次のお客さん（見本の間は1人だけ） @param {Stall} s */
function fillSeats(s) {
  const want = s.served < GUIDED ? 1 : SEATS;
  s.seats = s.seats.filter((i) => i >= 0);
  while (s.seats.length < want && s.next < s.orders.length) { s.arrived[s.next] = s.time; s.seats.push(s.next++); }
}

/** 時間を進める（焼き台に串がたまる）。たまった時 true @param {Stall} s @param {number} ms */
export function tick(s, ms) {
  if (s.done) return false;
  s.time += ms; s.refill += ms; let grew = false;
  while (s.refill >= REFILL_MS) {
    s.refill -= REFILL_MS;
    const order = s.turn === 'pork' ? /** @type {Meat[]} */ (['chicken', 'pork']) : /** @type {Meat[]} */ (['pork', 'chicken']);
    const m = order.find((x) => s.stock[x] < STOCK_MAX);
    if (m) { s.stock[m]++; s.turn = m; grew = true; }
  }
  if (s.stock.pork >= STOCK_MAX && s.stock.chicken >= STOCK_MAX) s.refill = 0;
  return grew;
}
/** 次の1本が焼けるまでの割合（0〜1。両方いっぱいなら 0） @param {Stall} s */
export const refillRate = (s) => (s.stock.pork >= STOCK_MAX && s.stock.chicken >= STOCK_MAX ? 0 : s.refill / REFILL_MS);

/** 手元の数え @param {Stall} s */
export function handCount(s) {
  const c = { sauce: 0, salt: 0, plain: 0, total: s.hand.length };
  for (const k of s.hand) { if (k.flavor) c[k.flavor]++; else c.plain++; }
  return c;
}

/** 焼けた串を一本取る @param {Stall} s @param {Meat} meat */
export function take(s, meat) {
  if (s.done) return false;
  if (s.stock[meat] <= 0) return fail(s, MEAT_NAME[meat] + 'の串が、まだ焼けていない（少し待つ）');
  if (s.hand.length >= HAND_MAX) return fail(s, '手元がいっぱい。多い分は「戻す」で台へ');
  s.stock[meat]--; s.hand.push({ meat, flavor: null }); s.sel = s.hand.length - 1; s.msg = ''; return true;
}
/** 手元の一本を選ぶ @param {Stall} s @param {number} i */
export function select(s, i) { if (i < 0 || i >= s.hand.length) return false; s.sel = i; s.msg = ''; return true; }

/** 選んだ一本にタレ／塩（もう味があれば付けかえ）。選んでいなければ、味のまだ無い最初の一本へ @param {Stall} s @param {Flavor} f */
export function flavor(s, f) {
  if (s.done) return false;
  if (!s.hand.length) return fail(s, 'まず串を取る');
  let i = s.sel >= 0 && s.sel < s.hand.length ? s.sel : s.hand.findIndex((k) => !k.flavor);
  if (i < 0) i = s.hand.length - 1;
  s.hand[i].flavor = f; s.msg = '';
  const next = s.hand.findIndex((k) => !k.flavor); s.sel = next >= 0 ? next : i; /* 味を付けたら、次の味のまだ無い串へ */
  return true;
}
/** 選んだ一本を台へ戻す（焼き台のストックに戻る） @param {Stall} s */
export function putBack(s) {
  if (s.done || !s.hand.length) return false;
  const i = s.sel >= 0 && s.sel < s.hand.length ? s.sel : s.hand.length - 1;
  const [k] = s.hand.splice(i, 1); s.stock[k.meat]++;
  s.sel = Math.min(i, s.hand.length - 1); s.msg = ''; return true;
}

const key = (/** @type {{meat:Meat,flavor:Flavor|null}} */ x) => x.meat + ':' + x.flavor;
/** 手元が、その席の人の注文と合っているか。合わなければ短い理由 @param {Stall} s @param {number} seat @returns {string} 空なら合っている */
export function whyNot(s, seat) {
  const oi = s.seats[seat]; if (oi == null || oi < 0) return 'そこには、だれもいない';
  const o = s.orders[oi], c = handCount(s);
  if (!c.total) return 'まず串を取る';
  if (c.total < o.length) return `本数が足りない（あと${o.length - c.total}本）`;
  if (c.total > o.length) return `本数が多い（${c.total - o.length}本「戻す」）`;
  for (const m of MEATS) { const w = o.filter((x) => x.meat === m).length, h = s.hand.filter((x) => x.meat === m).length; if (w !== h) return `${MEAT_NAME[m]}の串の数がちがう（注文は${orderText(o)}）`; } /* 肉のちがいを先に言う（味より先に気づきたい） */
  if (c.plain) return `味がまだの串がある（${c.plain}本）`;
  const want = o.map(key).sort().join(','), have = s.hand.map(key).sort().join(',');
  if (want !== have) return `味がちがう（注文は${orderText(o)}）`;
  return '';
}
/** その席の人の注文と、手元が合っているか @param {Stall} s @param {number} seat */
export const matches = (s, seat) => s.hand.length > 0 && !whyNot(s, seat);

/** エルゼに渡す → エルゼがその席の人へ @param {Stall} s @param {number} seat */
export function serve(s, seat) {
  if (s.done) return false;
  const w = whyNot(s, seat); if (w) { if (s.hand.length) { s.mistakes++; s.score = Math.max(0, s.score - MISS_PTS); } return fail(s, w); }
  const oi = s.seats[seat], waited = Math.max(0, s.time - (s.arrived[oi] ?? s.time));
  const g = { stick: PTS_PER_STICK * s.orders[oi].length, speed: Math.max(0, SPEED_MAX - Math.floor(waited / 1000) * SPEED_STEP) };
  s.score += g.stick + g.speed; s.gain = g;
  s.seats[seat] = -1; s.served++; s.hand = []; s.sel = -1; s.msg = '';
  fillSeats(s);
  if (s.served >= s.orders.length) s.done = true;
  return true;
}

/** 見本の間（最初の1人）の、エルゼの案内 @param {Stall} s */
export function guide(s) {
  if (s.done || s.served >= GUIDED) return '';
  return s.hand.length && !s.hand.some((k) => !k.flavor) && matches(s, 0) ? TUTOR[1] : TUTOR[0];
}
/** 見本の間に、次に押す所（'pork'・'chicken'・'sauce'・'salt'・'back'・'seat'） @param {Stall} s */
export function cueOf(s) {
  if (s.done || s.served >= GUIDED) return '';
  const o = s.orders[s.seats[0]]; if (!o) return '';
  if (matches(s, 0)) return 'seat';
  if (s.hand.length > o.length) return 'back';
  for (const m of MEATS) if (s.hand.filter((x) => x.meat === m).length < o.filter((x) => x.meat === m).length) return m;
  if (s.hand.some((k) => k.meat !== o[0].meat && !o.some((x) => x.meat === k.meat))) return 'back';
  const need = o.find((x) => !s.hand.some((k) => k.meat === x.meat && k.flavor === x.flavor));
  return need ? need.flavor : 'back';
}

/** @param {Stall} s @param {string} m */
function fail(s, m) { if (m) s.msg = m; return false; }
