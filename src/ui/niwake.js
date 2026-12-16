// @ts-check
// ミニゲーム帳「荷分け」（2026-12-01 サニー「もっと、ミニゲームやりたい」）：オットーの店に届いた木箱を、印（肉・炭・野菜）の合う棚へしまう。60秒で点数を競う。
// 第1章 2 交流の「置かれた木箱が通りにはみ出している」「ヴォルト『これ、どこか寄せようか？』」の場面から（遊びの決まり・点・言葉は Claude の仮。正本の設定は足さない）。
// 絵はコードで描いた仮（印は色だけでなく形と字で分ける）。背景だけ美術室の第1章ノベルの「荷車のそばの通り」。音は屋台の候補（sfx.mini.*）を仮に使う。
// 描画に依存しない決まり（箱の出方・点・格）は上の export。画面はその下。キー：← ↓ →（または 1 2 3）で棚、Esc でやめる。指・パッドの十字と A でも同じ

import { nearest } from './keynav.js';

export const MARKS = /** @type {const} */ (['肉', '炭', '野菜']);
export const PLAY_MS = 60000;
export const BEST_KEY = 'sr-mini-niwake-best';
/** ライオンと練習を一度でもしたか */
export const TUT_KEY = 'sr-mini-niwake-tut';
/** まちがえたあと、手が止まる長さ */
export const STUN_MS = 600;
/** 急ぎの箱：前に来てからこの時間までにしまうと2倍 */
export const RUSH_MS = 1300;
/** 後半の波が始まる時（「ここから大いそがし！」の合図。屋台と同じ作り。2026-12-02） */
export const BUSY_AT = 30000;
/** むずかしさ（2026-12-02。屋台と同じ3つ。サニー「あとから挑戦するのはレベルを選べたりしたらいいなあ」）。ふつう＝これまでの決まり */
export const LEVEL_KEY = 'sr-mini-niwake-level';
export const LEVEL_NAME = /** @type {Record<string, string>} */ ({ easy: 'やさしい', normal: 'ふつう', hard: 'むずかしい' });
/**
 * むずかしさごとの決まり。from：特別な箱（重・急ぎ）が出はじめる時／a・b：前半・後半の [重い箱の割合, 重＋急ぎの割合]／rushMs：急ぎの箱の時間／stun：まちがえた時に手が止まる長さ
 * @param {string} level
 */
export function levelCfg(level) {
  if (level === 'easy') return { from: BUSY_AT, a: [0, 0], b: [0.1, 0.2], rushMs: 1800, stun: 400 }; /* 前半はふつうの箱だけ。後半に少しだけ */
  if (level === 'hard') return { from: 3000, a: [0.22, 0.42], b: [0.3, 0.6], rushMs: 1000, stun: 800 };
  return { from: 8000, a: [0.15, 0.27], b: [0.22, 0.42], rushMs: RUSH_MS, stun: STUN_MS };
}

/**
 * 箱を1つ作る。kind：'' ふつう／'heavy' 重い箱（同じ棚を2回）／'rush' 急ぎの箱（すぐしまうと2倍）。はじめの8秒はふつうの箱だけ
 * @param {() => number} rng @param {number} t いままでの時間（ms） @param {string} [level] むずかしさ（無ければ ふつう）
 */
export function makeCrate(rng, t, level = 'normal') {
  const mark = MARKS[Math.floor(rng() * 3) % 3], r = rng();
  const L = levelCfg(level), [h, hr] = t < BUSY_AT ? L.a : L.b;
  const kind = t < L.from ? '' : r < h ? 'heavy' : r < hr ? 'rush' : ''; /* 後半は、重い箱と急ぎの箱が増える（点も上がる） */
  return { mark, kind, left: kind === 'heavy' ? 2 : 1 };
}
/**
 * しまったときの点：ふつう100・重い箱250・急ぎは間に合えば2倍。続けて当てると1割ずつ増える（6つ目まで）
 * @param {string} kind @param {number} combo この箱を入れて何個続けたか @param {boolean} quick 急ぎの箱に間に合ったか
 */
export function crateScore(kind, combo, quick) {
  const base = kind === 'heavy' ? 250 : kind === 'rush' && quick ? 200 : 100;
  return Math.round(base * (1 + 0.1 * Math.min(5, Math.max(0, combo - 1))));
}
/** 結果の格。目安の点は、どのむずかしさでも同じ（サニー 2026-12-02「このままでいい」：むずかしいほど高い点をねらえる）。目安は tools/sim-niwake.mjs（1回押すのに 1.2秒で約6400点、0.9秒で約8900点、0.55秒で約15600点） @param {number} score */
export const rankOf = (score) => (score >= 14000 ? '荷分けの名人' : score >= 8000 ? '一人前' : '見習い');
export const tierOf = (/** @type {number} */ score) => (score >= 14000 ? 3 : score >= 8000 ? 2 : 1);
/**
 * 次の段まで：名前・あと何点・いまの段の中でどこまで来たか（0〜1）。いちばん上の段なら null（2026-12-02 結果の頁に線で見せる）
 * @param {number} score @param {number[]} [steps] 段の目安の点 @param {string[]} [names]
 */
export function nextRank(score, steps = [8000, 14000], names = ['一人前', '荷分けの名人']) {
  const i = steps.findIndex((t) => score < t); if (i < 0) return null;
  const from = i ? steps[i - 1] : 0; return { name: names[i], left: steps[i] - score, part: Math.max(0, Math.min(1, (score - from) / (steps[i] - from))) };
}
/** 次の段までの線（結果の頁。屋台も同じ形を使う） @param {{ name: string, left: number, part: number }|null} n @param {string} cls */
export const nextBar = (n, cls) => (n ? `<div class="${cls}"><span class="bar"><i style="width:${Math.round(n.part * 100)}%"></i></span><small>${n.name}まで あと <b>${n.left}</b> 点</small></div>` : '');
/** 結果のオットーのひとこと（格と同じ目安） @param {number} score */
export const ottoSay = (score) => (score >= 14000 ? '倉庫ごとまかせたいくらいだ' : score >= 8000 ? '手が早いな。助かる' : '助かった。またいつでも来いよ');
/** ライオンの練習の言葉（メニューの案内役と同じ話し方） */
export const COACH = { start: 'いちばん前の箱の印を見てね。同じ印の棚を押すと、しまえるよ', ok: '上手！ 続けて当てると、点がふえるよ', heavy: '「重」の箱は、同じ棚を2回押してね', wrong: 'ちがう棚だよ。箱の印を、もう一度見てね', done: 'これで準備ばっちり！ 本番は60秒。金の「急ぎ」の箱は、すぐしまうと2倍だよ' };
/** 本番のオットーの声かけ（2026-12-02。顔つきの吹き出しで。サニー「ライオンやエルゼから吹き出しがあると言ってること分かりやすい」。言葉は Claude の仮） */
export const OTTO = { start: 'たのむぞ', heavy: '重いのは2回だ', rush: 'それは急ぎだ！', combo: 'いい調子だ', busy: '荷が増えてきたぞ！', wrong: '落ちつけ。印を見ろ', last: 'あと少しだ！' };
/** 練習で出す箱（決まった順） */
export const TUT_CRATES = [{ mark: '肉', kind: '', left: 1 }, { mark: '炭', kind: '', left: 1 }, { mark: '野菜', kind: '', left: 1 }, { mark: '肉', kind: 'heavy', left: 2 }, { mark: '炭', kind: '', left: 1 }];

/** 印の絵（形と字で分ける。肉＝丸・炭＝四角・野菜＝三角）。絵は美術室（2026-12-10 ART-NIWAKE assets/niwake/mark_*.png）、字は下にふちどりで小さく @param {string} m @param {number} s */
const MARK_FILE = /** @type {Record<string, string>} */ ({ 肉: 'meat', 炭: 'coal', 野菜: 'veg' });
function markSvg(m, s) {
  return `<svg class="nw-mark" viewBox="0 0 40 46" width="${s}" height="${Math.round(s * 46 / 40)}" aria-label="${m}" role="img"><image href="assets/niwake/mark_${MARK_FILE[m]}.png" x="0" y="0" width="40" height="40"/><text x="20" y="44.5" font-size="${m === '野菜' ? 9 : 10}" text-anchor="middle" fill="#fff8e8" stroke="#3a2c1e" stroke-width="2.6" paint-order="stroke" font-weight="700">${m}</text></svg>`;
}

/**
 * @param {{ onDone: () => void, sound?: any, store?: any }} o
 */
export function createNiwake({ onDone, sound, store }) {
  const box = document.createElement('div'); box.id = 'niwake'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '荷分け');
  document.body.append(box);
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  /** @type {'title'|'play'|'end'} */ let scene = 'title';
  let tut = false, tutDone = false, rng = Math.random, raf = 0, last = 0;
  /** @type {any} */ let G = null;
  const pickLevel = () => { try { const v = store?.getItem(LEVEL_KEY); return v && LEVEL_NAME[v] ? v : 'easy'; } catch { return 'easy'; } }; /* はじめは やさしい（屋台と同じ） */
  const bestKey = () => (pickLevel() === 'normal' ? BEST_KEY : BEST_KEY + '-' + pickLevel()); /* いちばんの記録は、むずかしさごと（ふつう＝前からの記録） */
  const best = () => { try { return Number(store?.getItem(bestKey()) || 0) || 0; } catch { return 0; } };
  /** そのむずかしさのいちばんの記録 @param {string} k */ const bestOf = (k) => { try { return Number(store?.getItem(BEST_KEY + (k === 'normal' ? '' : '-' + k)) || 0) || 0; } catch { return 0; } };
  const levelRow = () => `<div class="nw-levels" role="group" aria-label="むずかしさ"><span>むずかしさ</span>${Object.keys(LEVEL_NAME).map((k) => `<button type="button" data-lv="${k}" class="${pickLevel() === k ? 'on' : ''}">${LEVEL_NAME[k]}${bestOf(k) ? `<small>${bestOf(k)}</small>` : ''}</button>`).join('')}</div>`; /* ボタンの下に、そのむずかしさのいちばんの記録（まだなら出さない。2026-12-02） */
  const setLevel = (/** @type {string} */ v) => { try { store?.setItem(LEVEL_KEY, v); } catch { /* 覚えられなくても遊べる */ } };
  const tutSeen = () => { try { return store?.getItem(TUT_KEY) === '1'; } catch { return false; } };
  /** はじめて：ライオンが「いっしょに練習しよう」と言うので、目立つボタンと Enter も練習に（2026-12-05。串焼き屋と同じ） */ const firstTime = () => !tutSeen() && !tutDone;
  const sfx = (/** @type {string} */ id) => { try { sound?.play('sfx.mini.' + id); } catch { /* 鳴らせなくても遊べる */ } };
  const LION = '<img class="nw-lion" src="assets/ui/guide/lion_face.webp" alt="">';

  /** オットーの声かけを出す（本番だけ。heavy・rush は1回ずつ） @param {keyof typeof OTTO} k */
  function otto(k, ms = 2200) { if (!G || tut) return; if ((k === 'heavy' || k === 'rush') && G.told[k]) return; G.told[k] = true; G.otto = OTTO[k]; G.ottoT = ms; }
  function newGame() {
    const lv = tut ? 'normal' : pickLevel(), L = levelCfg(lv);
    G = { level: lv, rushMs: L.rushMs, stunMs: L.stun, t: 0, limit: tut ? 0 : PLAY_MS, q: [], score: 0, combo: 0, n: 0, miss: 0, stun: 0, frontAt: 0, say: tut ? COACH.start : '', pop: '', popT: 0, flash: -1, flashT: 0, tickAt: 0, banner: tut ? '' : 'はじめ！', bannerT: tut ? 0 : 900, busySaid: false, over: 0, otto: '', ottoT: 0, told: /** @type {Record<string, boolean>} */ ({}), tutLeft: tut ? TUT_CRATES.map((c) => ({ ...c })) : null };
    fill(); otto('start', 1800);
  }
  function fill() { while (G.q.length < 5) { if (G.tutLeft) { const c = G.tutLeft.shift(); if (!c) break; G.q.push(c); } else G.q.push(makeCrate(rng, G.t, G.level)); } }
  /* 遊び終わった直後は、0.6秒だけボタンを受けない（779-763）。棚のあった所に「ふつう」「もう一度」が出るので、最後の箱をつい2回押すと、むずかしさが変わったり、結果を見ないうちに始まったりした。その間は薄く見せる */
  let quietUntil = 0;
  const settling = () => performance.now() < quietUntil;
  function settle() { quietUntil = performance.now() + 600; if (!still()) box.querySelectorAll('.nw-foot, .nw-levels').forEach((b) => b.animate([{ opacity: 0.35 }, { opacity: 0.35, offset: 0.7 }, { opacity: 1 }], { duration: 750, easing: 'ease-out' })); }
  function finish() {
    if (tut) { tut = false; tutDone = true; try { store?.setItem(TUT_KEY, '1'); } catch { /* 覚えられなくても遊べる */ } scene = 'title'; draw(); settle(); return; }
    scene = 'end'; const b = best(); G.newBest = G.score > b; try { if (G.newBest) store?.setItem(bestKey(), String(G.score)); } catch { /* 記録できなくても遊べる */ }
    if (G.newBest) sfx('best'); draw(); settle();
  }
  /** 棚を押した @param {number} i 0〜2 */
  function shelf(i) {
    if (scene !== 'play' || !G || G.stun > 0 || G.over > 0) return;
    const c = G.q[0]; if (!c) return;
    G.flash = i; G.flashT = 220; G.flashBad = MARKS[i] !== c.mark;
    if (G.flashBad) { G.flashT = 420; /* まちがいは赤く少し長く（2026-12-10 自動改善：正しい時と同じ黄色に光っていた） */ G.combo = 0; G.miss++; G.stun = G.stunMs; G.pop = 'ちがう棚！'; G.popT = 700; if (tut) G.say = COACH.wrong; otto('wrong', 1500); sfx('miss'); draw(); shake(); if (!still()) box.querySelector(`[data-shelf="${i}"]`)?.animate([0, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 240 }); return; }
    c.left--;
    if (c.left > 0) { G.pop = 'もう一回！'; G.popT = 500; sfx('take'); draw(); heave(); return; }
    G.combo++; G.n++; G.got = G.got || [0, 0, 0]; G.got[i]++;
    const quick = c.kind === 'rush' && G.t - G.frontAt <= G.rushMs, pts = crateScore(c.kind, G.combo, quick);
    G.score += pts; G.pop = '+' + pts + (quick ? '　急ぎ、間に合った！' : '') /* 連続の数は右上に出ている（2026-12-09） */; G.popT = 700;
    const put = lift(i); G.q.shift(); G.frontAt = G.t; fill(); sfx(G.combo > 0 && G.combo % 5 === 0 ? 'combo' : 'serve');
    if (tut) { G.say = G.q[0]?.kind === 'heavy' ? COACH.heavy : COACH.ok; if (!G.q.length) { G.over = 900; G.banner = 'できた！'; sfx('end'); draw(); put(); return; } } /* 練習の最後の箱も、棚に入るのを見てから次へ */
    if (G.q[0]?.kind === 'heavy') otto('heavy'); else if (G.q[0]?.kind === 'rush') otto('rush'); else if (G.combo > 0 && G.combo % 5 === 0) otto('combo', 1500);
    draw(); put(); slide();
  }
  /* 箱の動き（2026-12-09 自動改善：しまった箱がぱっと消え、しまった手ごたえがなかった）。見た目だけで、動いているあいだも次の棚を押せる。動きをおさえる設定では出さない */
  const still = () => document.body.classList.contains('calm') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !box.animate;
  /** 前の箱の写しを、押した棚へ飛ばす。画面を描き直す前に形をとり、描き直したあとに動かす @param {number} i */
  function lift(i) {
    const f = box.querySelector('.nw-crate.front'), b = box.querySelector(`[data-shelf="${i}"]`); if (still() || !f || !b) return () => {};
    const r = f.getBoundingClientRect(), to = b.getBoundingClientRect(), cs = getComputedStyle(f), g = document.createElement('div'), svg = /** @type {SVGElement|undefined} */ (f.querySelector('svg')?.cloneNode(true));
    g.style.cssText = `position:fixed;z-index:74;pointer-events:none;box-sizing:border-box;display:flex;align-items:flex-start;justify-content:center;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:${cs.backgroundImage} center / contain no-repeat`; /* 飛ぶ箱も同じ木箱の絵（2026-12-10） */
    if (svg) { svg.style.width = '50%'; svg.style.height = 'auto'; svg.style.marginTop = '26%'; g.append(svg); }
    const dx = to.left + to.width / 2 - r.left - r.width / 2, dy = to.top + to.height / 2 - r.top - r.height / 2;
    return () => {
      document.body.append(g); const a = g.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.55}px, ${dy * 0.3 - 14}px) scale(.8)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.45)`, opacity: 0 }], { duration: 230, easing: 'ease-in', fill: 'forwards' });
      a.oncancel = () => g.remove(); setTimeout(() => g.remove(), 400);
      /* 箱が着いたら、棚が受けとめて小さくしずむ（2026-12-10 自動改善：棚の絵になったので、のせた手ごたえを棚にも） */
      a.onfinish = () => { g.remove(); box.querySelector(`[data-shelf="${i}"]`)?.animate([{ transform: 'none' }, { transform: 'translateY(3px) scale(1.03, .96)', offset: 0.35 }, { transform: 'translateY(-1px)', offset: 0.7 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); };
    };
  }
  /** 残りの箱が、1つずつ前へつめる */
  function slide() { if (!still()) box.querySelectorAll('.nw-lane .nw-crate').forEach((c, k) => c.animate([{ transform: k ? 'translateX(60%)' : 'translateX(45%) scale(.75)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' })); }
  /** ちがう棚：箱が首をふるようにゆれる */
  /* 重い箱の1回目：少し持ち上がって、どすんと戻る（2026-12-10 自動改善：2回押す重さを手に） */
  function heave() { if (!still()) box.querySelector('.nw-crate.front')?.animate([{ transform: 'none' }, { transform: 'translateY(-7px) rotate(-2deg)', offset: 0.35 }, { transform: 'translateY(2px) scale(1.04, .95)', offset: 0.7 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); }
  function shake() { if (!still()) box.querySelector('.nw-crate.front')?.animate([0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 280 }); }
  function step(/** @type {number} */ dt) {
    if (scene !== 'play' || !G) return;
    if (G.over > 0) { G.over -= dt; if (G.over <= 0) finish(); return; } /* 「そこまで！」のあいだは止まる */
    if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) { G.banner = ''; draw(); } }
    if (G.limit && !G.busySaid && G.t >= BUSY_AT) { G.busySaid = true; G.banner = 'ここから大いそがし！'; G.bannerT = 1300; otto('busy'); sfx('combo'); draw(); }
    G.t += dt; if (G.stun > 0) { G.stun -= dt; if (G.stun <= 0) draw(); }
    if (G.ottoT > 0) { G.ottoT -= dt; if (G.ottoT <= 0) { G.otto = ''; draw(); } }
    if (G.popT > 0) { G.popT -= dt; if (G.popT <= 0) { G.pop = ''; draw(); } }
    if (G.flashT > 0) { G.flashT -= dt; if (G.flashT <= 0) { G.flash = -1; draw(); } }
    if (G.limit) {
      const sec = Math.ceil((G.limit - G.t) / 1000); if (sec <= 10 && sec > 0 && sec !== G.tickAt) { G.tickAt = sec; sfx('tick'); if (sec === 10) { otto('last'); draw(); } }
      const bar = /** @type {HTMLElement|null} */ (box.querySelector('.nw-time i')); if (bar) bar.style.width = Math.max(0, 100 - G.t / G.limit * 100) + '%';
      const rush = /** @type {HTMLElement|null} */ (box.querySelector('.nw-rush i')); if (rush) rush.style.width = Math.max(0, 100 - (G.t - G.frontAt) / G.rushMs * 100) + '%';
      if (G.t >= G.limit) { G.over = 900; G.banner = 'そこまで！'; G.bannerT = 0; sfx('end'); draw(); }
    }
  }
  const crateHtml = (/** @type {any} */ c, /** @type {boolean} */ front) => `<div class="nw-crate${front ? ' front' : ''}${c.kind ? ' k-' + c.kind : ''}">${markSvg(c.mark, front ? 54 : 30)}${c.kind === 'heavy' ? `<em>重 ×${c.left}</em>` : c.kind === 'rush' ? `<em>急ぎ</em>${front ? '<span class="nw-rush"><i></i></span>' : ''}` : ''}</div>`;
  const card = (/** @type {string} */ inner) => `<div class="nw-card">${inner}</div>`;
  /* 題と結果の頁のカーソル（779-800）。前は Enter で「はじめる」、←→ で むずかしさ しか出来ず、コントローラーでは「ライオンと練習」をもう一度えらべなかった。
     どのボタンかは名前で覚える（描き直すたびにボタンが作り直されるため）。はじめは目立つボタンに乗っているとみなす */
  let cur = '';
  const nameOf = (/** @type {Element} */ b) => (b.hasAttribute('data-lv') ? 'lv:' + b.getAttribute('data-lv') : 'k:' + b.getAttribute('data-k'));
  const menu = () => [...box.querySelectorAll('.nw-levels button, .nw-foot button')];
  const curBtn = () => menu().find((b) => nameOf(b) === cur) || box.querySelector('.nw-foot .go');
  function showCur() { box.querySelector('.kcur')?.classList.remove('kcur'); if (!cur || scene === 'play') return; const b = curBtn(); if (b) { cur = nameOf(b); b.classList.add('kcur'); } }
  /** @param {string} ak */
  function moveCur(ak) {
    const ms = menu(), at = curBtn(), i = at ? ms.indexOf(at) : -1; if (i < 0) return;
    const n = nearest(ms.map((b) => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), i, ak);
    let to = n < 0 ? ms[i] : ms[n]; const inRow = ms[i].hasAttribute('data-lv');
    if (to.hasAttribute('data-lv') && !inRow) to = box.querySelector('.nw-levels .on') || to; /* むずかしさの列へ上がる時は、いまの むずかしさ の上へ（通っただけで変わらない） */
    cur = nameOf(to); if (inRow && to.hasAttribute('data-lv')) { setLevel(String(to.getAttribute('data-lv'))); draw(); } else showCur();
  }
  function draw() { paint(); showCur(); }
  function paint() {
    if (scene === 'title') {
      box.innerHTML = card(`<p class="nw-chap">ミニゲーム帳</p><h2>荷分け</h2><p class="nw-rest">届いた木箱を、印の合う棚へ。60秒で点数を競う。</p>` +
        `<ol class="nw-steps"><li><b>1</b>${crateHtml({ mark: '肉', kind: '', left: 1 }, false)}<span>前の箱の印を見る</span></li><li><b>2</b><i class="nw-shelfpic">${markSvg('肉', 30)}</i><span>同じ印の棚を押す</span></li><li><b>3</b>${crateHtml({ mark: '炭', kind: 'heavy', left: 2 }, false)}<span>「重」は2回押す</span></li><li><b>4</b>${crateHtml({ mark: '野菜', kind: 'rush', left: 1 }, false)}<span>金の「急ぎ」はすぐしまうと2倍</span></li></ol>` + /* 文より絵で（サニー「テキストだけでは情報はキャッチできない」） */
        (tutDone || !tutSeen() ? `<p class="nw-say">${LION}<span class="nw-bub">${tutDone ? COACH.done : 'はじめてなら、いっしょに練習しよう。時間は気にしなくていいよ'}</span></p>` : '') +
        (firstTime() ? '' : levelRow()) + `<div class="nw-foot">${firstTime() ? '<button type="button" class="go" data-k="tut">ライオンと練習</button><button type="button" data-k="start">はじめる</button>' : '<button type="button" class="go" data-k="start">はじめる</button><button type="button" data-k="tut">ライオンと練習</button>'}<button type="button" data-k="end">閉じる</button></div><p class="nw-keys">矢印でえらんで Enter・Esc で閉じる（遊ぶ時は ← ↓ → か 1 2 3 で棚）</p>`);
      return;
    }
    if (scene === 'end') {
      box.innerHTML = card(`<p class="nw-chap">荷分け</p><h2>${G.score} 点</h2><ol class="nw-ladder" aria-label="${rankOf(G.score)}">${['見習い', '一人前', '荷分けの名人'].map((t, i) => `<li class="${i + 1 < tierOf(G.score) ? 'got' : i + 1 === tierOf(G.score) ? 'now' : ''}">${t}</li>`).join('')}</ol>${nextBar(nextRank(G.score), 'nw-next')}` + /* 格は3段のはしご（屋台と同じ。いまの段が赤い札。2026-12-02） */ /* しまった箱を棚ごとに、棚の絵で（2026-12-10 自動改善） */ `<div class="nw-got">${MARKS.map((m, i) => `<span>${markSvg(m, 22)}<b>${(G.got || [0, 0, 0])[i]}</b></span>`).join('')}</div><p class="nw-rest"><span>しまった箱 ${G.n}個</span><span>まちがい ${G.miss}回</span></p>` +
        `<p>${G.newBest ? '<b class="nw-new">いちばんの記録！</b>' : `いちばんの記録 ${best()} 点`}<small class="nw-lvname">（${LEVEL_NAME[G.level]}）</small></p><div class="nw-says"><span class="face" aria-hidden="true"></span><p><b>オットー</b>${ottoSay(G.score)}</p></div><div class="nw-foot"><button type="button" class="go" data-k="start">もう一度</button><button type="button" data-k="end">おわる</button></div>`);
      return;
    }
    const q = G.q.slice(0, 5);
    box.innerHTML = card(`<div class="nw-top"><b>${tut ? '練習（ライオンと一緒に）' : '荷分け'}</b>${tut ? '<button type="button" data-k="tutquit">練習をやめる</button>' : `<span class="nw-time"><i style="width:${Math.max(0, 100 - G.t / G.limit * 100)}%"></i></span>`}<span class="nw-score">${G.score} 点${G.combo >= 2 ? `　${G.combo}連続` : ''}</span></div>` +
      `<div class="nw-lane${G.stun > 0 ? ' stun' : ''}">${q.map((c, i) => crateHtml(c, i === 0)).join('')}<span class="nw-pop">${esc(G.pop || '')}</span>${G.banner ? `<span class="nw-banner">${esc(G.banner)}</span>` : ''}</div>` +
      (tut ? `<p class="nw-say">${LION}<span class="nw-bub">${esc(G.say || '')}</span></p>` : `<div class="nw-says nw-cheer${G.otto ? '' : ' off'}"><span class="face" aria-hidden="true"></span><p><b>オットー</b>${esc(G.otto || '　')}</p></div>`) + /* 本番：オットーの声かけの行（無い時も高さは取っておく。札がゆれない） */
      `<div class="nw-shelves">${MARKS.map((m, i) => `<button type="button" data-shelf="${i}" class="${G.flash === i ? (G.flashBad ? 'on no' : 'on') : ''}${tut && G.stun <= 0 && G.q[0]?.mark === m ? ' cue' : ''}">${markSvg(m, 40)}<small>${['←', '↓', '→'][i]}</small></button>`).join('')}</div>`);
  }
  function loop(/** @type {number} */ now) {
    if (box.hidden) { raf = 0; return; }
    const dt = Math.min(100, now - (last || now)); last = now; step(dt);
    raf = requestAnimationFrame(loop);
  }
  function start() { cur = ''; /* 終わったら、また目立つボタンから */ newGame(); scene = 'play'; last = 0; draw(); if (!raf) raf = requestAnimationFrame(loop); }
  function close() { tut = false; tutDone = false; box.hidden = true; if (raf) cancelAnimationFrame(raf); raf = 0; scene = 'title'; onDone(); }

  /* 押した瞬間に動かす（pointerdown） */
  box.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const b = /** @type {Element} */ (e.target).closest('button'); if (!b) return;
    e.preventDefault(); if (settling()) return; cur = ''; /* 指やマウスで押したら、カーソルは消す */
    press(b);
  });
  /** @param {Element} b */
  function press(b) {
    const k = b.getAttribute('data-k');
    if (k === 'start') { tut = false; tutDone = false; start(); }
    else if (k === 'tut') { tut = true; tutDone = false; start(); }
    else if (k === 'tutquit') { tut = false; scene = 'title'; draw(); }
    else if (k === 'end') close();
    else if (b.hasAttribute('data-lv')) { setLevel(String(b.getAttribute('data-lv'))); draw(); }
    else if (b.hasAttribute('data-shelf')) shelf(Number(b.getAttribute('data-shelf')));
  }
  for (const ev of ['pointerup', 'touchstart', 'touchmove', 'touchend', 'click']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (box.hidden) return; e.stopPropagation(); if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (scene !== 'play' && e.key.startsWith('Arrow')) { e.preventDefault(); if (!settling()) moveCur(e.key); return; }
    if (scene !== 'play') { if (key === 'enter' || key === ' ') { e.preventDefault(); if (settling()) return; const b = curBtn(); if (b) press(b); } else if (key === 'escape') { e.preventDefault(); close(); } return; }
    e.preventDefault();
    const i = /** @type {Record<string, number>} */ ({ arrowleft: 0, arrowdown: 1, arrowright: 2, 1: 0, 2: 1, 3: 2, a: 0, s: 1, d: 2 })[key];
    if (i !== undefined) shelf(i);
    else if (key === 'escape') { if (tut) { tut = false; scene = 'title'; draw(); } else close(); }
  }, true);

  /** @param {{ rng?: () => number }} opt */
  function open(opt = {}) {
    rng = opt.rng || Math.random; quietUntil = 0; cur = ''; tut = false; tutDone = false;
    try { sound?.preload?.('sfx.mini.'); } catch { /* 読めなくても遊べる */ }
    box.hidden = false; scene = 'title'; draw();
  }
  return { open, isOpen: () => !box.hidden };
}
