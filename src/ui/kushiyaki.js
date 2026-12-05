// @ts-check
import { symbolSvg } from './symbol.js';
import { nextRank, nextBar } from './niwake.js'; /* 次の段までの線（荷分けと同じ形） */
// 串焼き屋の屋台（2026-12-01 作り直し。サニー「イメージこんな感じに本にしていってほしい（頁あそび）。オットーに話しかけても、ミニゲーム帳でもできるように。
// スコアとかが出るような面白いのに。料理ゲームみたいに何の肉、たれ塩選ぶみたいなゲーム」）。
// 開いた本の見開き：左の頁＝注文帳（お客さん）、右の頁＝焼き台。肉（鶏・豚・牛）を選んで焼き台へ → ちょうどよく焼けたら取る → たれか塩 → お客さんに渡す。
// 物語の中（第1章「2 交流」）：練習。お客さん3組・時間なし・エルゼが手順を教える。章のあと（オットー・ミニゲーム帳）：90秒でスコア。いちばんの記録は冒険の記録に残す。
// 決まり（焼ける速さ・点数・お客さんの待つ長さ）と、遊びの中の短い言葉は Claude の仮（provisional）。報酬（お金など）は v02 で未決なので付けない。
// 会話の行に { mini: 'kushiyaki' }（練習）／{ mini: 'kushiyaki-again' }（オットーで「手伝っていくか？」）があると開き、終わると会話の次の行へ（src/main.js）。

export const MEATS = /** @type {const} */ (['鶏', '豚', '牛']);
export const FLAVORS = /** @type {const} */ (['たれ', '塩']);
/** 焼け具合（0＝生、1＝ちょうど焼けた頃）。焼き台で1秒に COOK_PER_SEC だけ進む */
export const COOK_PER_SEC = 0.25;
/** @param {number} c */
export const cookZone = (c) => (c < 0.7 ? 'raw' : c <= 1.0 ? 'just' : c <= 1.6 ? 'done' : 'burnt'); /* ちょうど約1.2秒、よく焼け約2.4秒のあいだに取れば渡せる */
/** @type {Record<string, string>} */
export const ZONE_NAME = { raw: '生焼け', just: 'ちょうど', done: 'よく焼け', burnt: '焦げ' };
export const PLAY_MS = 90000; /* 2026-12-02 サニー「ミニゲーム短いのかな……ちょっと物足りない」：90秒→90秒。前半・まん中・後半の3つの波で、だんだん忙しくなる（levelAt） */
/** 後半の波が始まる時（ここで「ここから大いそがし！」の合図） */
export const RUSH_AT = 45000;
/** 結果の頁にならべる串の数（12本だとスマホ横で折り返すか、縮んで1本の棒に見えた。2026-12-01） */
export const SOLD_SHOW = 8;
export const BEST_KEY = 'sr-mini-kushiyaki-best';
/** 音の候補（A＝音楽室のおすすめ／B＝比べる方）。聞き比べのあいだだけの切り替え（2026-12-01） */
export const SFX_KEY = 'sr-mini-kushiyaki-sfx';

/**
 * 注文を一つ作る（描画に依存しない。テスト用）
 * @param {() => number} rng @param {boolean} story 練習は1本ずつ
 * @returns {{ meat: string, flavor: string, n: number }}
 */
export function makeOrder(rng, story, two = 0.35) {
  return { meat: MEATS[Math.floor(rng() * 3)], flavor: FLAVORS[Math.floor(rng() * 2)], n: story ? 1 : (rng() < two ? 2 : 1) };
}

/* むずかしさ（2026-12-01 サニー「初めてだと難しい、だんだん難しくして欲しい、それかものがたりでは簡単なやつだけであとから挑戦するのはレベルを選べたりしたらいいなあ」）：
   物語の中の本番は「やさしい」だけ。本棚・オットーの再プレイは、やさしい／ふつう／むずかしい を選べる（はじめは やさしい）。どのレベルも、はじめはゆっくりで、時間がたつと少しずつ忙しくなる */
export const LEVEL_KEY = 'sr-mini-kushiyaki-level';
export const LEVEL_NAME = /** @type {Record<string, string>} */ ({ easy: 'やさしい', normal: 'ふつう', hard: 'むずかしい' });
/**
 * その時のむずかしさ。slots＝お客さんの席の数、two＝2本たのむ割合、wait＝待ってくれる長さ（ms）、rush・big＝特別なお客さんの割合、cook＝焼ける速さ（1秒あたり）、respawn＝渡したあと次の人が来るまで（ms）
 * @param {string} level @param {number} t はじまってからの時間（ms）
 */
export function levelAt(level, t) {
  /* どのレベルも3つの波：はじめ（〜15秒）ならし → まん中（〜45秒）→ 後半（45秒〜、合図のあと）いちばん忙しい */
  const w = t < 15000 ? 0 : t < RUSH_AT ? 1 : 2;
  if (level === 'easy') return [{ slots: 1, two: 0, wait: 30000, rush: 0, big: 0, cook: 0.22, respawn: 1200 }, { slots: 2, two: 0, wait: 30000, rush: 0, big: 0, cook: 0.22, respawn: 1100 }, { slots: 3, two: 0.2, wait: 28000, rush: 0, big: 0, cook: 0.22, respawn: 900 }][w];
  if (level === 'hard') return [{ slots: 3, two: 0.3, wait: 18000, rush: 0, big: 0, cook: 0.3, respawn: 700 }, { slots: 3, two: 0.5, wait: 15000, rush: 0.2, big: 0.15, cook: 0.3, respawn: 700 }, { slots: 3, two: 0.6, wait: Math.max(9000, 14000 - (t - RUSH_AT) / 9), rush: 0.25, big: 0.2, cook: 0.3, respawn: 600 }][w];
  return [{ slots: 2, two: 0, wait: 26000, rush: 0, big: 0, cook: COOK_PER_SEC, respawn: 900 }, { slots: 3, two: 0.25, wait: 22000, rush: 0.1, big: 0.07, cook: COOK_PER_SEC, respawn: 900 }, { slots: 3, two: 0.35, wait: Math.max(13000, 20000 - (t - RUSH_AT) / 7), rush: 0.15, big: 0.1, cook: COOK_PER_SEC, respawn: 800 }][w];
}


/**
 * 特別なお客さん（2026-12-01 サニー「もう少し楽しみたい」）：本番だけ、はじまって8秒たってから、ときどき来る。
 * rush＝急ぎ（待てる時間が半分ほど・点数1.5倍）、big＝大口（3本たのむ）。練習（物語・ライオン）では来ない
 * @param {() => number} rng @param {number} t はじまってからの時間（ミリ秒） @param {boolean} story
 * @returns {'rush'|'big'|null}
 */
export function specialOf(rng, t, story, rate = t < 8000 ? { rush: 0, big: 0 } : { rush: 0.15, big: 0.1 }) {
  if (story || !(rate.rush + rate.big)) return null;
  const r = rng();
  return r < rate.rush ? 'rush' : r < rate.rush + rate.big ? 'big' : null;
}
export const SPECIAL = { rush: { name: '急ぎ', wait: 0.55, mul: 1.5 }, big: { name: '大口', n: 3, mul: 1 } };

/**
 * 手元の串で、その注文に渡せるか（描画に依存しない。テスト用）
 * @param {{ meat: string, flavor: string, n: number }} order
 * @param {{ meat: string, cook: number, flavor: string|null }[]} hand
 * @returns {{ ok: boolean, use: number[], why: string }}
 */
export function serveCheck(order, hand) {
  /** @type {number[]} */ const use = [];
  for (let i = 0; i < hand.length && use.length < order.n; i++) { const h = hand[i], z = cookZone(h.cook); if (h.meat === order.meat && h.flavor === order.flavor && (z === 'just' || z === 'done')) use.push(i); }
  if (use.length >= order.n) return { ok: true, use, why: '' };
  const same = hand.filter((h) => h.meat === order.meat);
  const why = !same.length ? `${order.meat}がまだ手元にないよ` : same.every((h) => !h.flavor) ? `${order.flavor}がまだだよ` : same.some((h) => h.flavor && h.flavor !== order.flavor) && !same.some((h) => h.flavor === order.flavor) ? `${order.flavor}で、って言ったのに` : same.some((h) => cookZone(h.cook) === 'raw') ? 'まだ生焼けだよ' : `${order.n}本ほしいな`;
  return { ok: false, use: [], why };
}

/**
 * 渡したときの点数（描画に依存しない。テスト用）
 * 1本100、ちょうど焼けた串は1本+50、待たせなかったら最大+50、続けて渡すと1割ずつ増える（6組目まで）
 * @param {number} n @param {number} just ちょうどの本数 @param {number} waitLeft 待てる残り（0〜1） @param {number} combo この注文を入れて何組続けたか
 */
export function scoreFor(n, just, waitLeft, combo) {
  const base = n * 100 + just * 50 + Math.round(Math.max(0, Math.min(1, waitLeft)) * 50);
  return Math.round(base * (1 + 0.1 * Math.min(5, Math.max(0, combo - 1))));
}
/** 練習の終わりのエルゼのひとこと（物語の途中なので「まだ続く」言葉。すぐあとの台本の「助かった」と重ならない） @param {boolean} again */
export const endSay = (again) => (again ? '助かった。みんなに渡せたよ' : 'いい調子。このまま一緒に回そう');

/** 結果のオットーのひとこと。目安は tools/sim-kushiyaki.mjs（1回の操作 1.0秒でまん中 約2000点、0.6秒で約4000点）から（2026-12-01） @param {number} score */
/** 結果の格（オットーのひとことと同じ目安） @param {number} score */
export const rankOf = (score) => (score >= 5200 ? '屋台の名人' : score >= 2700 ? '一人前' : '見習い');
export const ottoSay = (score) => (score >= 5200 ? '店をまかせたいくらいだ' : score >= 2700 ? 'いい手際だ' : '助かった。またいつでも来いよ');

/* 絵（2026-12-01 美術室 ART-KUSHI-STALL-20261201。tools/add-kushiyaki-art.py で assets/mini/kushiyaki/ へ縮めて写した。前はコードで描いた仮の串だった） */
const ART = 'assets/mini/kushiyaki/';
const MEAT_EN = /** @type {Record<string, string>} */ ({ 鶏: 'chicken', 豚: 'pork', 牛: 'beef' });
/** 焼け具合の名前 → 絵の名前 */ export const ZONE_ART = /** @type {Record<string, string>} */ ({ raw: 'under', just: 'just', done: 'well', burnt: 'burnt' });
/** 串の絵（焼け具合で絵が変わる。味がついていれば、たれのつや・塩の粒を重ねる） @param {string} meat @param {number} cook @param {string|null} flavor */
function skewerImg(meat, cook, flavor) {
  const fl = flavor === 'たれ' ? 'sauce' : flavor === '塩' ? 'salt' : '';
  return `<span class="kb-sk"><img src="${ART}skewer_${MEAT_EN[meat]}_${ZONE_ART[cookZone(cook)]}.webp" alt="">${fl ? `<img class="fl" src="${ART}flavor_${fl}.webp" alt="">` : ''}</span>`;
}
/** 肉の札の小さい絵 @param {string} m */
const meatIcon = (m) => `<img class="kb-meat" src="${ART}meat_${MEAT_EN[m]}.webp" alt="">`;
/** 屋台の絵の名前を全部（開いたときに先に読んでおく。焼けるにつれて変わる串の絵が、遊んでいる途中で遅れて出ないように） */
export const ART_FILES = [
  ...Object.values(MEAT_EN).flatMap((m) => [...Object.values(ZONE_ART).map((z) => `skewer_${m}_${z}.webp`), `meat_${m}.webp`]),
  'flavor_sauce.webp', 'flavor_salt.webp', 'customer_regular_01.webp', 'customer_regular_02.webp', 'customer_regular_03.webp', 'customer_hurry.webp', 'customer_bulk.webp',
  'grill_normal.webp', 'grill_bright.webp', 'serving_board.webp', 'festival_background.webp',
];
/** @type {HTMLImageElement[]} */ const artKeep = [];
function preloadArt() { if (artKeep.length || typeof Image === 'undefined') return; for (const f of ART_FILES) { const im = new Image(); im.src = ART + f; artKeep.push(im); } }
/** お客さんの顔（急ぎ・大口はその人の絵。ふつうのお客さんは3人を順に） @param {any} c */
const faceOf = (c) => `<img class="kb-face" src="${ART}customer_${c.sp === 'rush' ? 'hurry' : c.sp === 'big' ? 'bulk' : 'regular_0' + (1 + ((c.no || 0) % 3))}.webp" alt="">`;

/** @param {{ onDone: () => void, sound?: { play: (k: string, offset?: number, vary?: any) => boolean, stop?: (k: string) => void }, store?: { getItem: (k: string) => string|null, setItem: (k: string, v: string) => void } }} o */
/**
 * 焼く音のくり返し：鳴らせたときだけ「鳴っている」にする（まだ音を読みかけで鳴らせなかったら、次のコマでまた試す。
 * 2026-12-01 音楽室の確認 revision4：前は先に印を付けたので、読めたあとも鳴らなかった）。閉じたら試すコマが止まるので、あとから鳴りだすことはない
 * @param {any} sound @param {() => string} loopId
 */
/** 串を焼き台に置く「じゅっ」の強弱3種（2026-12-05 音楽室。サニー「そういうSEも豊富に」）。毎回どれかを選ぶ */
export const GRILL_PUTS = ['sfx.mini.grill.put-weak', 'sfx.mini.grill.put-medium', 'sfx.mini.grill.put-strong'];
export const grillPut = (/** @type {() => number} */ rnd = Math.random) => GRILL_PUTS[Math.min(2, Math.floor(rnd() * 3))];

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

/** ミニゲーム帳の練習を一度でもしたか（はじめてのときだけ、ライオンが「いっしょに練習しよう」と声をかける） */
export const TUT_KEY = 'sr-mini-kushiyaki-tut';
/* 練習の案内（2026-12-01 サニー「らいおんの説明かチュートリアル簡単なのあるといいかな」）：物語の中はエルゼ、ミニゲーム帳の練習はメニューの案内役のライオン（話し方も同じ「〜だよ」） */
export const COACH = {
  lion: { start: 'まず注文帳を見てね。同じ肉を押すと、焼き台にのるよ', grill: '焼き色がついて金の印が出たら、焼き台の串を押して取ってね。焦がすと減点だよ', took: '注文の味に合わせて、たれか塩を押してね', season: 'できたら、注文帳のお客さんを押して渡そう', next: '上手！ 次のお客さんも、同じ手順だよ' },
};

/* 物語の中の流れ（2026-12-01 サニー「いきなりミニゲームが始まるんじゃなくて、ミニゲームの前に説明があるじゃん。それをするのがライオン。チュートリアルもライオン、本番にはエルゼが吹き出しで声掛け」
   「マリオパーティのミニゲームを調べて参考にしてほしい」）：マリオパーティは、ミニゲームの前にかならず短い説明の画面（ルールを一言・コツ・操作）があり、そこから練習もできて、「スタート」の合図で始まる。
   ここでも (1) ライオンの説明の頁 → (2) ライオンと練習（3組、時間なし）→ (3) 本番 90秒（「はじめ！」「そこまで！」の合図、エルゼが吹き出しで声をかける）。言葉は Claude の仮 */
export const BRIEF = {
  hello: '遊び方を説明するね',
  rule: '注文どおりの串を焼いて、お客さんへ渡そう。制限時間は90秒。たくさん渡して、高得点を目指そう。', /* シナリオ室 TXT-010 */
  steps: ['肉を選んで焼き台へ', '金の印が出たら取る', 'たれか塩で味つけ', '注文のお客さんへ渡す'],
  tip: '焦がすと減点。金の印の「ちょうど」で取ると、点が高いよ',
  ready: '準備ばっちり！ 本番は、エルゼが声をかけてくれるよ',
};
/** 本番のエルゼの声かけ（物語の中の本番だけ。吹き出しで出す） */
export const ELZE = { start: 'お客さん、来たよ！', serve: 'その調子！', combo: 'いい流れ！', just: '焼き加減、ばっちり', burnt: 'あ、焦げちゃった。次いこう', rush: '急ぎのお客さんだよ', big: 'まとめての注文だよ', left: 'ごめん、帰っちゃった', busy: 'お客さん、増えてきた！', last: 'あと少し！' };

export function createKushiyaki({ onDone, sound, store }) {
  const box = document.createElement('div'); box.id = 'kushi'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '串焼き屋の屋台');
  document.body.append(box);
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  /** @type {'ask'|'title'|'brief'|'play'|'end'} */ let scene = 'title';
  let story = false, again = false, rng = Math.random, raf = 0, last = 0;
  let inStory = false, pracDone = false; /* inStory：物語の会話から開いた（説明の頁 → 練習 → 本番）。story は「練習の決まり（時間なし・3組・ライオンの案内）」で遊んでいるあいだだけ true。pracDone：物語の練習を終えた */
  let tut = false, tutDone = false; /* tut：ライオンと練習している（練習のしくみは物語の練習と同じ）。tutDone：練習を終えて、はじめの頁にもどったところ */
  /* 練習の案内は、物語の中でもライオン（2026-12-01 サニー「そもそもライオンは串焼きのミニゲームでチュートリアルとして出てくるようにとお願いした」。前は本棚の練習だけライオンで、物語の中はエルゼだった） */
  const coach = (/** @type {keyof typeof COACH.lion} */ k) => { if (G) G.cue = CUE[k] || ''; return COACH.lion[k]; }; /* 言葉は顔からの吹き出しで出す。いっしょに、次に押す所を光らせる（cue） */
  const CUE = /** @type {Record<string, string>} */ ({ start: 'meat', grill: 'grill', took: 'flav', season: 'cust', next: 'meat' }); /* 2026-12-01 サニー「テキストだけで見せられても情報はキャッチできないので視覚的な効果を大切にして欲しい」 */
  const tutSeen = () => { try { return store?.getItem(TUT_KEY) === '1'; } catch { return false; } };
  /** はじめて（まだライオンと練習していない）：ライオンが「いっしょに練習しよう」と言うので、目立つボタンと Enter も練習に（2026-12-05。前は「はじめる」が目立っていた） */ const firstTime = () => !tutSeen() && !tutDone;
  /** @type {any} */ let G = null;
  /* むずかしさ：物語の本番は やさしい。ほかは選んだ物（覚えておく） */
  const pickLevel = () => { try { const v = store?.getItem(LEVEL_KEY); return v && LEVEL_NAME[v] ? v : 'easy'; } catch { return 'easy'; } };
  const level = () => (inStory || story ? 'easy' : pickLevel());
  const bestKey = () => BEST_KEY + (level() === 'normal' ? '' : '-' + level());
  const best = () => { try { return Number(store?.getItem(bestKey()) || 0) || 0; } catch { return 0; } };
  /** そのむずかしさのいちばんの記録 @param {string} k */ const bestOf = (k) => { try { return Number(store?.getItem(BEST_KEY + (k === 'normal' ? '' : '-' + k)) || 0) || 0; } catch { return 0; } };
  const levelRow = () => `<div class="kb-levels" role="group" aria-label="むずかしさ"><span>むずかしさ</span>${Object.keys(LEVEL_NAME).map((k) => `<button type="button" data-lv="${k}" class="${pickLevel() === k ? 'on' : ''}">${LEVEL_NAME[k]}${bestOf(k) ? `<small>${bestOf(k)}</small>` : ''}</button>`).join('')}</div>`; /* ボタンの下に、そのむずかしさのいちばんの記録（まだなら出さない。2026-12-02） */
  const say = (/** @type {string} */ t, ms = 1800) => { if (G) { G.say = t; G.sayT = ms; } };
  /** 本番のエルゼの声かけ（物語の本番と、本棚から遊ぶ本番。練習では出さない。2026-12-02：前は物語の本番だけだった。荷分けのオットーとそろえた） */ const elze = (/** @type {keyof typeof ELZE} */ k, ms = 2400) => { if (G && !story && !tut) { G.elze = ELZE[k]; G.elzeT = ms; G.elzeAt = G.t; } };
  /* 音（2026-12-01 音楽室の候補 A。data/audio.json の sfx.mini.*）。焼き台に串があるあいだだけ焼ける音をくり返す */
  const setB = () => { try { return store?.getItem(SFX_KEY) === 'B'; } catch { return false; } };
  const sid = (/** @type {string} */ id) => 'sfx.mini.' + id + (setB() ? '.b' : '');
  const sfx = (/** @type {string} */ id) => { try { sound?.play(sid(id)); } catch { /* 鳴らせなくても遊べる */ } };
  const sizzle = makeSizzle(sound, () => sid('grill.loop'));

  function newGame() {
    G = { t: 0, limit: story ? 0 : PLAY_MS, grill: [null, null, null, null], hand: [], cust: [null, null, null], spawn: story ? [0, 99999, 99999] : [0, 700, 1400], score: 0, combo: 0, served: 0, just: 0, burnt: 0, goal: story ? 3 : 0, made: 0, say: story ? COACH.lion.start : '', sayT: story ? 99999 : 0, cue: story ? 'meat' : '', pop: [], newBest: false, banner: story ? '' : 'はじめ！', bannerT: story ? 0 : 900, bannerAt: 0, over: 0, elze: '', elzeT: 0, elzeAt: 0, lastSaid: false };
    elze('start', 2800);
  }
  function spawnCust(/** @type {number} */ i) {
    if (story && G.made >= G.goal) { G.spawn[i] = 99999; return; }
    const L = levelAt(level(), G.t);
    if (!story && i >= L.slots) { G.spawn[i] = 1000; return; } /* まだ開いていない席（はじめは少ない席で、だんだん増える） */
    const o = makeOrder(rng, story, L.two), sp = specialOf(rng, G.t, story, L), w0 = story ? 0 : L.wait;
    if (sp === 'big') o.n = SPECIAL.big.n;
    const wait = sp === 'rush' ? Math.round(w0 * SPECIAL.rush.wait) : w0;
    G.cust[i] = { ...o, wait, left: wait, sp, no: G.made }; G.made++;
    if (sp) { say(sp === 'rush' ? 'お客さん「急いでるんだ、早めに頼むよ」' : 'お客さん「みんなの分、三本たのむよ」', 1600); elze(sp === 'rush' ? 'rush' : 'big'); }
  }

  // ---- 進める ----
  function step(/** @type {number} */ dt) {
    if (scene !== 'play' || !G) return;
    if (G.over > 0) { G.over -= dt; G.overEl = 900 - G.over; if (G.over <= 0) finish(); return; } /* 「そこまで！」の合図のあいだは止まる */
    G.t += dt;
    if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) G.banner = ''; }
    if (G.limit && !G.rushSaid && G.t >= RUSH_AT) { G.rushSaid = true; G.banner = 'ここから大いそがし！'; G.bannerT = 1300; G.bannerAt = G.t; elze('busy', 2600); sfx('combo'); } /* 後半の波の合図 */
    if (G.elzeT > 0) { G.elzeT -= dt; if (G.elzeT <= 0) G.elze = ''; }
    if (G.sayT > 0) { G.sayT -= dt; if (G.sayT <= 0) G.say = ''; }
    for (const g of G.grill) if (g) { const z0 = cookZone(g.cook); g.cook += levelAt(level(), G.t).cook * dt / 1000; if (z0 === 'raw' && cookZone(g.cook) === 'just') sfx('just'); }
    sizzle(G.grill.some((/** @type {any} */ g) => g));
    if (G.limit) { const sec = Math.ceil((G.limit - G.t) / 1000); if (sec <= 10 && sec > 0 && sec !== G.tickAt) { G.tickAt = sec; sfx('tick'); if (!G.lastSaid) { G.lastSaid = true; elze('last', 2800); } } }
    G.cust.forEach((/** @type {any} */ c, /** @type {number} */ i) => {
      if (!c) { G.spawn[i] -= dt; if (G.spawn[i] <= 0) spawnCust(i); return; }
      if (c.wait) { c.left -= dt; if (c.left <= 0) { G.cust[i] = null; G.spawn[i] = 1500; G.combo = 0; say('お客さん「もういいよ……」'); elze('left'); } }
    });
    G.pop = G.pop.filter((/** @type {any} */ p) => (p.t -= dt) > 0);
    if (G.limit && G.t >= G.limit) { G.over = 900; G.banner = 'そこまで！'; G.bannerT = 900; G.bannerAt = G.t; sizzle(false); sfx('end'); }
    else if (story && G.served >= G.goal) finish();
  }
  /** 練習を途中でやめて、はじめの頁へ */
  function leaveTut() { tut = false; story = false; box.classList.remove('story'); sizzle(false); scene = 'title'; draw(); }
  /* 結果の頁を絵で（2026-12-02 サニー「テキストだけで見せられても情報はキャッチできない」）：
     格は3段のはしご（見習い → 一人前 → 屋台の名人。いまの段までが光る）、渡した串をならべる、エルゼの言葉は顔つきの吹き出し */
  const rankLadder = (/** @type {number} */ score) => { const n = score >= 5200 ? 3 : score >= 2700 ? 2 : 1; return `<ol class="kb-ladder" aria-label="${rankOf(score)}">${['見習い', '一人前', '屋台の名人'].map((t, i) => `<li class="${i + 1 < n ? 'got' : i + 1 === n ? 'now' : ''}">${t}</li>`).join('')}</ol>${nextBar(nextRank(score, [2700, 5200], ['一人前', '屋台の名人']), 'kb-next')}`; }; /* はしごの下に、次の段までの線 */
  const soldRow = () => (G?.sold || []).length ? `<div class="kb-sold" aria-hidden="true">${G.sold.slice(0, SOLD_SHOW).map((/** @type {any} */ h) => skewerImg(h.meat, h.cook, h.flavor)).join('')}${G.sold.length > SOLD_SHOW ? `<span>＋${G.sold.length - SOLD_SHOW}</span>` : ''}</div>` : '';
  function finish() {
    if (inStory && story) { story = false; pracDone = true; box.classList.remove('story'); sizzle(false); sfx('end'); scene = 'brief'; draw(); return; } /* 物語の練習を終えたら、ライオンの説明の頁へもどる（次は本番へ） */
    if (tut) { tut = false; story = false; tutDone = true; box.classList.remove('story'); try { store?.setItem(TUT_KEY, '1'); } catch { /* 覚えられなくても遊べる */ } sizzle(false); sfx('end'); scene = 'title'; draw(); return; }
    scene = 'end';
    { const b = best(); G.newBest = G.score > b; try { if (G.newBest) store?.setItem(bestKey(), String(G.score)); } catch { /* 記録できなくても遊べる */ } }
    sizzle(false); if (G.newBest) sfx('best'); draw();
  }

  // ---- 操作 ----
  function putMeat(/** @type {string} */ m) {
    const i = G.grill.indexOf(null); if (i < 0) { say('焼き台がいっぱい'); return; }
    G.grill[i] = { meat: m, cook: 0 }; if (setB()) sfx('grill.put'); else try { sound?.play(grillPut()); } catch { /* 鳴らせなくても遊べる */ }
    if (story && G.served === 0 && G.hand.length === 0) say(coach('grill'), 99999);
  }
  function takeGrill(/** @type {number} */ i) {
    const g = G.grill[i]; if (!g) return;
    const z = cookZone(g.cook);
    if (z === 'raw') { say('まだ生焼け'); return; }
    if (z === 'burnt') { G.grill[i] = null; G.burnt++; G.score = Math.max(0, G.score - 20); say('焦げてしまった……'); elze('burnt'); sfx('burnt'); return; }
    if (G.hand.length >= 3) { say('手元がいっぱい（押すと捨てられる）'); return; }
    G.grill[i] = null; G.hand.push({ meat: g.meat, cook: g.cook, flavor: null }); sfx('take');
    if (story && G.served === 0) say(coach('took'), 99999);
  }
  function season(/** @type {string} */ f) {
    const h = G.hand.find((/** @type {any} */ x) => !x.flavor); if (!h) { say(G.hand.length ? 'もう味がついているよ' : '先に、焼けた串を取って'); return; }
    h.flavor = f; sfx(f === 'たれ' ? 'tare' : 'salt');
    if (story && G.served === 0) say(coach('season'), 99999);
  }
  function dropHand(/** @type {number} */ i) { if (G.hand[i]) { G.hand.splice(i, 1); say('串を下げた'); } }
  function serve(/** @type {number} */ i) {
    const c = G.cust[i]; if (!c) return;
    const r = serveCheck(c, G.hand);
    if (!r.ok) { say('お客さん「' + r.why + '」'); G.combo = 0; if (G) G.elze = ''; sfx('miss'); return; } /* まちがえた時は、お客さんの言葉（何がちがうか）を見せる。エルゼの吹き出しは同じ所に出るので、出さない・出ていたら消す（2026-12-02 スマホ横で重なっていた） */
    const used = r.use.map((k) => G.hand[k]), just = used.filter((/** @type {any} */ h) => cookZone(h.cook) === 'just').length;
    G.hand = G.hand.filter((/** @type {any} */ _, /** @type {number} */ k) => !r.use.includes(k));
    G.combo++; const pts = story ? 0 : Math.round(scoreFor(c.n, just, c.wait ? c.left / c.wait : 1, G.combo) * (c.sp ? SPECIAL[/** @type {'rush'|'big'} */ (c.sp)].mul : 1));
    G.score += pts; G.served++; G.just += just; (G.sold = G.sold || []).push(...used.map((/** @type {any} */ h) => ({ meat: h.meat, cook: h.cook, flavor: h.flavor }))); if (c.sp === 'rush') G.rushN = (G.rushN || 0) + 1; else if (c.sp === 'big') G.bigN = (G.bigN || 0) + 1; G.cust[i] = null; G.spawn[i] = story ? 500 : levelAt(level(), G.t).respawn;
    G.pop.push({ i, txt: story ? 'ありがとう！' : '+' + pts + (c.sp === 'rush' ? '　急ぎ×1.5' : c.sp === 'big' ? '　大口' : '') + (just ? '　ちょうど！' : '') + (G.combo > 1 ? `　${G.combo}組つづけて` : ''), t: 1500 });
    if (story) say(G.served >= G.goal ? '' : coach('next'), 99999); else { say('ナハト「はい、お待たせ」', 1200); elze(G.combo >= 3 ? 'combo' : just ? 'just' : 'serve'); }
    sfx(G.combo > 1 && !story ? 'combo' : 'serve');
  }

  // ---- 描く ----
  const card = (/** @type {string} */ inner) => `<div class="kb-panel"><div class="kb-card">${inner}</div></div>`;
  const briefCard = (/** @type {string} */ inner) => `<div class="kb-panel"><div class="kb-card kb-brief">${inner}</div></div>`; /* 説明の頁は横に広い札（4つの手順が1行にならぶ） */
  /* 絵つきの手順（4つ）。物語の説明の頁と、本棚のはじめの頁で同じ物を使う（2026-12-02 はじめの頁は文だけだった） */
  const stepsHtml = () => `<ol class="kb-steps">${BRIEF.steps.map((t, i) => `<li><b>${i + 1}</b>${[meatIcon('鶏'), skewerImg('鶏', 0.85, null), skewerImg('鶏', 0.85, 'たれ'), '<img class="kb-stepimg" src="' + ART + 'customer_regular_01.webp" alt="">'][i]}<span>${t}</span></li>`).join('')}</ol>`;
  function draw() {
    if (scene === 'ask') { box.innerHTML = card(`<p class="kb-chap">${symbolSvg({ ring: false, size: 12, cls: 'kb-star' })}ミニゲーム帳${symbolSvg({ ring: false, size: 12, cls: 'kb-star' })}</p><h2>串焼き屋の屋台</h2><div class="kb-says otto"><span class="face" aria-hidden="true"></span><p><b>オットー</b>手伝っていくか？</p></div><p class="kb-rest">90秒で、注文どおりに串を渡す。</p>${levelRow()}<div class="kb-foot"><button type="button" class="go" data-k="start">手伝う</button><button type="button" data-k="end">また今度</button></div><button type="button" class="kb-ab" data-k="ab" title="音の候補を切りかえる（聞き比べ用）">音：${setB() ? 'B' : 'A'}</button>`); return; }
    if (scene === 'title') { box.innerHTML = briefCard(`<p class="kb-chap">${symbolSvg({ ring: false, size: 12, cls: 'kb-star' })}ミニゲーム帳${symbolSvg({ ring: false, size: 12, cls: 'kb-star' })}</p><h2>串焼き屋の屋台</h2>${stepsHtml()}<p class="kb-rest">90秒で点数を競う。</p>${tutDone || !tutSeen() ? `<p class="kb-lion"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="kb-bub">${tutDone ? 'これで準備ばっちり！ 本番は90秒で、たくさん渡すほど点が上がるよ。ときどき「急ぎ」や「大口」のお客さんも来るよ' : 'はじめてなら、いっしょに練習しよう。時間は気にしなくていいよ'}</span></p>` : ''}${firstTime() ? '' : levelRow()}<div class="kb-foot">${firstTime() ? '<button type="button" class="go" data-k="tut">ライオンと練習</button><button type="button" data-k="start">はじめる</button>' : '<button type="button" class="go" data-k="start">はじめる</button><button type="button" data-k="tut">ライオンと練習</button>'}<button type="button" data-k="end">閉じる</button></div><p class="kb-keys">${firstTime() ? '' : '←→ でむずかしさ・'}A（Enter）で${firstTime() ? 'ライオンと練習' : 'はじめる'}・B（Esc）で閉じる</p><button type="button" class="kb-ab" data-k="ab" title="音の候補を切りかえる（聞き比べ用）">音：${setB() ? 'B' : 'A'}</button>`); return; }
    if (scene === 'brief') { /* ライオンの説明の頁（マリオパーティの説明の画面にならう：ルールを一言・手順・コツ。ここから練習も本番も） */
      box.innerHTML = briefCard(`<p class="kb-chap">串焼き屋の手伝い</p><h2>あそびかた</h2><p class="kb-lion"><img src="assets/ui/guide/lion_face.webp" alt=""><span class="kb-bub">${pracDone ? BRIEF.ready : BRIEF.hello}</span></p>` +
        `<p class="kb-rest">${BRIEF.rule}</p>${stepsHtml()}` +
        `<p class="kb-rest kb-tip">コツ：${BRIEF.tip}</p><div class="kb-foot"><button type="button" class="${pracDone ? '' : 'go'}" data-k="sprac">ライオンと練習</button><button type="button" class="${pracDone ? 'go' : ''}" data-k="sreal">本番へ</button></div><p class="kb-keys">十字（矢印）で選ぶ・A（Enter）で押す</p>`);
      return;
    }
    if (scene === 'end') {
      box.innerHTML = inStory
        ? card(`<h2>串焼き屋の手伝い</h2>${rankLadder(G.score)}${soldRow()}<div class="kb-says"><span class="face" aria-hidden="true"></span><p><b>エルゼ</b>${endSay(false)}</p></div><p class="kb-rest kb-stats"><span>${G.score} 点</span><span>${G.served}組のお客さんに、串を渡した</span></p><div class="kb-foot"><button type="button" class="go" data-k="end">つづける</button></div>`)
        : card(`<p class="kb-chap">串焼き屋の屋台</p><h2>${G.score} 点</h2>${rankLadder(G.score)}${soldRow()}<p class="kb-rest kb-stats"><span>渡したお客さん ${G.served}組${G.rushN || G.bigN ? `（${[G.rushN ? '急ぎ ' + G.rushN + '組' : '', G.bigN ? '大口 ' + G.bigN + '組' : ''].filter(Boolean).join('・')}）` : ''}</span><span>ちょうど焼けた串 ${G.just}本</span>${G.burnt ? `<span>焦がした串 ${G.burnt}本</span>` : ''}</p><p>${G.newBest ? '<b class="kb-new">いちばんの記録！</b>' : `いちばんの記録 ${best()} 点`}<small class="kb-lvname">（${LEVEL_NAME[level()]}）</small></p><div class="kb-says otto"><span class="face" aria-hidden="true"></span><p><b>オットー</b>${ottoSay(G.score)}</p></div><div class="kb-foot"><button type="button" class="go" data-k="start">もう一度</button><button type="button" data-k="end">おわる</button></div><button type="button" class="kb-ab" data-k="ab" title="音の候補を切りかえる（聞き比べ用）">音：${setB() ? 'B' : 'A'}</button>`);
      return;
    }
    const left = G.limit ? Math.max(0, Math.ceil((G.limit - G.t) / 1000)) : null;
    const cust = G.cust.map((/** @type {any} */ c, /** @type {number} */ i) => {
      const pop = G.pop.find((/** @type {any} */ p) => p.i === i);
      if (!c) return `<div class="kb-cust empty">${pop ? `<span class="kb-pop">${esc(pop.txt)}</span>` : '<span class="kb-wait">……</span>'}</div>`;
      const w = c.wait ? Math.max(0, c.left / c.wait) : 1;
      return `<button type="button" class="kb-cust${c.sp ? ' sp-' + c.sp : ''}" data-cust="${i}">${faceOf(c)}${c.sp ? `<em class="kb-sp">${SPECIAL[/** @type {'rush'|'big'} */ (c.sp)].name}</em>` : ''}<span class="kb-ord">${meatIcon(c.meat)}<b>${c.meat}・${c.flavor}</b><i>×${c.n}</i></span>${c.wait ? `<span class="kb-pat"><i style="width:${(w * 100).toFixed(0)}%;background:${w < 0.3 ? '#c0503a' : '#7a9a4a'}"></i></span>` : ''}<em class="kb-key">${'ZXC'[i]}</em></button>`;
    }).join('');
    const grill = G.grill.map((/** @type {any} */ g, /** @type {number} */ i) => g ? `<button type="button" class="kb-slot z-${cookZone(g.cook)}" data-grill="${i}">${skewerImg(g.meat, g.cook, null)}<small>${g.meat}・${ZONE_NAME[cookZone(g.cook)]}</small><span class="kb-cook"><i style="width:${Math.min(100, g.cook / 1.9 * 100).toFixed(0)}%"></i></span><em class="kb-key">${'QWER'[i]}</em></button>` : '<div class="kb-slot empty"><small>あき</small></div>').join('');
    const hand = [0, 1, 2].map((i) => { const h = G.hand[i]; return h ? `<button type="button" class="kb-hand" data-hand="${i}" title="押すと下げる">${skewerImg(h.meat, h.cook, h.flavor)}<small>${h.meat}・${h.flavor || '味なし'}</small></button>` : '<span class="kb-hand empty"></span>'; }).join('');
    box.innerHTML = `<div class="kb-book"><div class="kb-page kb-left"><h3>注文帳</h3><div class="kb-custs">${cust}</div><p class="kb-say${story ? ' lion' : ''}">${story ? '<img class="kb-lionface" src="assets/ui/guide/lion_face.webp" alt="">' : ''}${story ? (G.say ? `<span class="kb-bub">${esc(G.say)}</span>` : '') : G.elze ? '' : esc(G.say || '')}</p></div>` /* エルゼの吹き出しが出ているあいだは、同じ所の一言は出さない（重ならないように） */ +
      `<div class="kb-page kb-right"><div class="kb-top">${left !== null ? `<span class="kb-time${left <= 10 ? ' hurry' : ''}">のこり ${left} 秒</span><span class="kb-score">${G.score} 点${G.combo > 1 ? `　<small>${G.combo}組つづけて</small>` : ''}</span><button type="button" class="kb-quit" data-k="end">やめる</button>` : `<span class="kb-score">練習（ライオンと一緒に）　${G.served}／${G.goal}</span>${tut ? '<button type="button" class="kb-quit" data-k="tutquit">やめる</button>' : inStory ? '<button type="button" class="kb-quit" data-k="squit">説明にもどる</button>' : ''}`}</div>` +
      `<div class="kb-grill${G.grill.some(Boolean) ? ' hot' : ''}">${grill}</div><div class="kb-meats">${MEATS.map((m, k) => `<button type="button" data-meat="${m}">${meatIcon(m)}<span>${m}</span><em class="kb-key">${k + 1}</em></button>`).join('')}</div>` +
      `<div class="kb-row"><div class="kb-hands"><span class="kb-lbl">手元</span>${hand}</div><div class="kb-flav">${FLAVORS.map((f, k) => `<button type="button" data-flav="${f}" class="f${k}">${f}<em class="kb-key">${k ? 'S' : 'T'}</em></button>`).join('')}</div></div></div></div>`;
    if (story && G.cue) { /* 練習：次に押す所を光らせる（注文に合う肉・焼けた串・注文の味・お客さん） */
      const c0 = G.cust.find(Boolean), q = G.cue === 'meat' ? (c0 ? `[data-meat="${c0.meat}"]` : '[data-meat]') : G.cue === 'grill' ? '.kb-slot.z-just, .kb-slot.z-done' : G.cue === 'flav' ? (c0 ? `[data-flav="${c0.flavor}"]` : '[data-flav]') : '[data-cust]';
      for (const el of /** @type {NodeListOf<HTMLElement>} */ (box.querySelectorAll(q))) { el.classList.add('cue'); el.style.animationDelay = '-' + Math.round(G.t % 1800) + 'ms'; } /* 光の点滅も、時間を渡して続ける */
    }
    /* 画面は毎コマ描き直すので、入る動きには「始まってからの時間」を animation-delay の負の値で渡す（渡さないと毎コマ動きの頭にもどり、合図も吹き出しもずっと透明のままだった。2026-12-01 画面写真で見つけた） */
    if (G.banner) box.insertAdjacentHTML('beforeend', `<div class="kb-banner" style="animation-delay:-${Math.round(G.over > 0 ? (G.overEl || 0) : G.t - (G.bannerAt || 0))}ms">${esc(G.banner)}</div>`);
    if (G.elze) box.insertAdjacentHTML('beforeend', `<div class="kb-elze" style="animation-delay:-${Math.round(G.t - (G.elzeAt || 0))}ms"><span class="face" aria-hidden="true"></span><p><b>エルゼ</b>${esc(G.elze)}</p></div>`);
    markCur();
  }

  /* コントローラー・矢印キーで遊ぶ（2026-12-01：コントローラーは矢印・Enter（A）・Escape（B）しか送らないので、遊ぶ場面で何もできなかった）。
     矢印で、押せる物（客・焼き台・肉・手元・たれ／塩）のあいだを、向きにいちばん近い物へ動く。A で押す。印は矢印を使ってから出す（指で遊ぶときは出さない） */
  let cur = '';
  const idOf = (/** @type {Element} */ b) => { for (const a of ['meat', 'grill', 'flav', 'hand', 'cust']) if (b.hasAttribute('data-' + a)) return a + ':' + b.getAttribute('data-' + a); return ''; };
  const playBtns = () => [.../** @type {NodeListOf<HTMLElement>} */ (box.querySelectorAll('button'))].filter((b) => idOf(b) && b.getBoundingClientRect().width > 0);
  function markCur() {
    if (!cur || scene !== 'play') return;
    const b = playBtns().find((x) => idOf(x) === cur); if (b) b.classList.add('kb-cur'); else cur = '';
  }
  function moveCur(/** @type {string} */ dir) {
    const bs = playBtns(); if (!bs.length) return;
    const now = bs.find((x) => idOf(x) === cur);
    if (!now) { cur = idOf(bs.find((x) => x.hasAttribute('data-meat')) || bs[0]); return; }
    const c = (/** @type {Element} */ e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const [x0, y0] = c(now), [vx, vy] = ({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] })[dir] || [0, 0];
    let best = null, bestS = Infinity;
    for (const b of bs) {
      if (b === now) continue;
      const [x, y] = c(b), along = (x - x0) * vx + (y - y0) * vy, side = Math.abs((x - x0) * vy) + Math.abs((y - y0) * vx);
      if (along <= 4) continue;
      const s = along + side * 2; if (s < bestS) { bestS = s; best = b; }
    }
    if (best) cur = idOf(best);
  }
  /** 押した物の働き（指・マウス・A ボタンで同じ） @param {Element} b */
  function act(b) {
    if (b.hasAttribute('data-meat')) putMeat(String(b.getAttribute('data-meat')));
    else if (b.hasAttribute('data-grill')) takeGrill(Number(b.getAttribute('data-grill')));
    else if (b.hasAttribute('data-flav')) season(String(b.getAttribute('data-flav')));
    else if (b.hasAttribute('data-hand')) dropHand(Number(b.getAttribute('data-hand')));
    else if (b.hasAttribute('data-cust')) serve(Number(b.getAttribute('data-cust')));
  }

  function loop(/** @type {number} */ now) {
    if (box.hidden) { raf = 0; return; }
    const dt = Math.min(100, now - (last || now)); last = now;
    step(dt); if (scene === 'play') draw();
    raf = requestAnimationFrame(loop);
  }
  function start() { newGame(); cur = ''; scene = 'play'; last = 0; draw(); if (!raf) raf = requestAnimationFrame(loop); }

  /* 押した瞬間に動かす（pointerdown）。毎フレーム描き直すので click だと押した場所が消えて届かないことがある */
  box.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const b = /** @type {Element} */ (e.target).closest('button'); if (!b || b.hasAttribute('disabled')) return;
    e.preventDefault();
    const k = b.getAttribute('data-k');
    if (k === 'start') { tut = false; tutDone = false; story = false; box.classList.remove('story'); start(); return; }
    if (b.hasAttribute('data-lv')) { try { store?.setItem(LEVEL_KEY, String(b.getAttribute('data-lv'))); } catch { /* 覚えられなくても遊べる */ } draw(); return; }
    if (k === 'tutquit') { leaveTut(); return; }
    if (k === 'sprac') { story = true; box.classList.add('story'); start(); return; } /* 物語：ライオンと練習 */
    if (k === 'sreal') { story = false; box.classList.remove('story'); start(); return; } /* 物語：本番（エルゼが声をかける） */
    if (k === 'squit') { story = false; box.classList.remove('story'); sizzle(false); scene = 'brief'; draw(); return; }
    if (k === 'tut') { tut = true; tutDone = false; story = true; box.classList.add('story'); start(); return; }
    if (k === 'end') { close(); return; }
    if (k === 'ab') { try { store?.setItem(SFX_KEY, setB() ? 'A' : 'B'); } catch { /* 切りかえられなくても遊べる */ } sfx('serve'); draw(); return; }
    if (scene !== 'play' || G.over > 0) return;
    act(b);
    draw();
  });
  for (const ev of ['pointerup', 'touchstart', 'touchmove', 'touchend', 'click']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (box.hidden) return; e.stopPropagation(); if (e.repeat) return;
    const key = e.key.toLowerCase();
    if ((scene === 'ask' || (scene === 'title' && !firstTime())) && (key === 'arrowleft' || key === 'arrowright')) { /* はじめての最初の画面は「むずかしさ」を出さない（やさしいのまま。2026-12-05 自動改善：サニー「はじめは情報を少なく」） */ e.preventDefault(); const ks = Object.keys(LEVEL_NAME), n = ks.indexOf(pickLevel()) + (key === 'arrowright' ? 1 : -1); try { store?.setItem(LEVEL_KEY, ks[Math.max(0, Math.min(ks.length - 1, n))]); } catch { /* 覚えられなくても遊べる */ } draw(); return; } /* ←→ でむずかしさ */
    if (scene !== 'play') { if (key === 'enter' || key === ' ') { e.preventDefault(); if (scene === 'end' && inStory) close(); else if (scene === 'brief') { story = !pracDone; box.classList.toggle('story', story); start(); } else if (scene === 'title' && firstTime()) { tut = true; tutDone = false; story = true; box.classList.add('story'); start(); } else start(); } else if (key === 'escape') { e.preventDefault(); close(); } return; }
    e.preventDefault(); if (G.over > 0) return;
    const arrow = /** @type {Record<string,string>} */ ({ arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down' })[key];
    if (arrow) moveCur(arrow);
    else if (key === 'enter' || key === ' ') { const b = playBtns().find((x) => idOf(x) === cur); if (b) act(b); else moveCur('right'); }
    else if (key === 'escape') { if (tut) { leaveTut(); return; } if (inStory && story) { story = false; box.classList.remove('story'); sizzle(false); scene = 'brief'; draw(); return; } if (!story) { close(); return; } } /* B：やめる（練習のときは、やめるボタンと同じく出さない） */
    else if (/^[1-3]$/.test(key)) putMeat(MEATS[Number(key) - 1]);
    else if (key.length === 1 && 'qwer'.includes(key)) takeGrill('qwer'.indexOf(key));
    else if (key === 't') season('たれ'); else if (key === 's') season('塩');
    else if (key.length === 1 && 'zxc'.includes(key)) serve('zxc'.indexOf(key));
    draw();
  }, true);

  /** @param {{ ask?: boolean, story?: boolean, rng?: () => number }} opt */
  function open(opt = {}) {
    inStory = !!opt.story; pracDone = false; story = false; again = !!opt.ask; rng = opt.rng || Math.random; tut = false; tutDone = false;
    try { /** @type {any} */ (sound)?.preload?.('sfx.mini.'); } catch { /* 読めなくても遊べる */ }
    preloadArt(); /* 絵も、開いたときに読む */ /* 屋台の音は、開いたときに読む（起動を軽く） */
    box.hidden = false; box.classList.remove('story');
    scene = inStory ? 'brief' : again ? 'ask' : 'title'; draw(); /* 物語の中：いきなり始めず、ライオンの説明の頁から */
  }
  function close() { tut = false; tutDone = false; inStory = false; story = false; box.hidden = true; sizzle(false); if (raf) cancelAnimationFrame(raf); raf = 0; scene = 'title'; onDone(); }
  return { open, isOpen: () => !box.hidden };
}
