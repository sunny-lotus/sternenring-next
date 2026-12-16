// @ts-check
// 屋台の手伝い（物語用の画面）。決まりは src/core/stall-serve.js。
// 2026-12-05 サニーの遊び方に作り直し：左の頁＝並んだ3人の注文（押すと、エルゼがその人へ渡す）、右の頁＝焼き台（豚と鳥が時間でたまる）・手元・タレ／塩・戻す。
// 紙を巻く手順は無し。時間切れなし。最初の1人は見本（1人だけ並び、エルゼが案内し、次に押す所が光る）。
// 会話の行に { mini: 'yatai' } があると開き、6人に渡し終えると閉じて会話の次の行へ（src/main.js）。{ mini: 'kushiyaki-again' }（オットーの「手伝っていくか？」）も、ここを ask で開く（743-6）。
// 串の絵は焼き台ゲームと同じ（skewer_<肉>_just ＋ 味の絵 flavor_<味> を重ねる）。
import { arrowKey, arrowNav, nearest } from './keynav.js';
import { makeSizzle, grillPut } from './grill-sound.js';
import { newStall, tick, refillRate, take, select, flavor, putBack, serve, matches, guide, cueOf, orderText, handCount, FLAVOR_NAME, MEAT_NAME, MEATS, STOCK_MAX, FIRST_CALL, GUIDED, SEATS, stallRank, stallTier } from '../core/stall-serve.js';
/** いちばんの点の置き場（冒険の記録の store。2026-12-05 点数を足した） */
export const YATAI_BEST = 'sr-mini-yatai-best';

const IMG = 'assets/mini/kushiyaki/';
const CUSTOMERS = ['customer_regular_01', 'customer_regular_02', 'customer_regular_03', 'customer_hurry', 'customer_bulk', 'customer_regular_02'];

/** @param {{ onDone: () => void, sound?: { play: (k: string) => void }, store?: { getItem: (k: string) => string|null, setItem: (k: string, v: string) => void } }} o */
export function createYatai({ onDone, sound, store }) {
  const box = document.createElement('div'); box.id = 'yatai'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '屋台の手伝い');
  document.body.append(box);
  /* 読み上げ用（画面には出さない）：まちがいの理由・エルゼの案内を、書きかわるたびに読む */
  const live = document.createElement('div'); live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'; document.body.append(live);
  /** @type {ReturnType<typeof newStall>} */ let S = newStall();
  let asking = false, ended = false, canQuit = false, shake = '', whyT = 0, timer = 0, last = 0, grown = '', popT = 2500, best = 0, newBest = false;
  const play = (/** @type {string} */ k) => { try { sound?.play(k); } catch { /* 音が無くてもよい */ } };
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  /** 串の絵（肉＋味） @param {string} meat @param {string|null} fl */
  const stick = (meat, fl) => `<span class="yt-stick"><img src="${IMG}skewer_${meat}_just.webp" alt="">${fl ? `<img class="fl" src="${IMG}flavor_${fl}.webp" alt="">` : ''}</span>`;

  /* 矢印とパッド（十字＋A）のカーソル（779-798）。前は 1〜9 の数字キーしか効かず、パッドでは串を1本も取れなかった。物語ではじめて手伝う時は途中で出られないので、そこで止まっていた。
     描き直すたびに札が作り直されるので、どの札か（名前）で覚える。はじめの矢印は、次にする事（光っている所）から */
  let cur = '';
  const TARGETS = '.yt-cust[data-seat],.yt-gr[data-y],.yt-sk[data-sk],.yt-obj[data-y],.yt-btn[data-y]:not(:disabled),.yt-quit';
  const nameOf = (/** @type {HTMLElement} */ b) => (b.dataset.seat != null ? 'seat:' + b.dataset.seat : b.dataset.sk != null ? 'sk:' + b.dataset.sk : 'y:' + b.dataset.y);
  const targets = () => /** @type {HTMLElement[]} */ ([...box.querySelectorAll(TARGETS)]);
  function showCur() {
    box.querySelector('.kcur')?.classList.remove('kcur'); if (!cur) return;
    const ts = targets(), kind = cur.split(':')[0];
    const el = ts.find((b) => nameOf(b) === cur) || ts.filter((b) => nameOf(b).startsWith(kind + ':') && kind !== 'y').pop() || ts.find((b) => b.classList.contains('cue')) || ts.find((b) => b.dataset.y === 'pork') || ts[0]; /* 渡した客・手元の串が無くなったら、残りの隣へ */
    if (el) { cur = nameOf(el); el.classList.add('kcur'); }
  }
  /** 矢印 @param {string} ak */
  function moveCur(ak) {
    const ts = targets(); if (!ts.length) return;
    if (!cur) { cur = nameOf(ts.find((b) => b.classList.contains('cue')) || ts.find((b) => b.dataset.y === 'pork') || ts[0]); showCur(); return; }
    const i = ts.findIndex((b) => nameOf(b) === cur), n = nearest(ts.map((b) => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), i, ak);
    if (n < 0) return;
    const inHand = cur.startsWith('sk:'); let to = ts[n];
    if (to.dataset.sk != null && !inHand) to = ts.find((b) => b.dataset.sk === String(S.sel)) || to; /* ほかの所から手元へ入る時は、いま選んでいる串（味のまだ無い串）へ。通りすがりに、味の付いた串を選び直さない */
    cur = nameOf(to); play('sfx.ui.select'); const sk = to.dataset.sk;
    if (sk != null) { select(S, Number(sk)); draw(); } else showCur(); /* 手元の串は、合わせただけで選ぶ（そのままタレ・塩へ行ける） */
  }
  function draw() { paint(); showCur(); }
  function paint() {
    /* 743-6（2026-12-05）：オットーの「手伝っていくか？」（会話の kushiyaki-again）は、まず選ぶ頁。手伝う＝始める、また今度＝そのまま会話の次へ */
    if (asking) { let b = 0; try { b = Number(store?.getItem(YATAI_BEST) || 0) || 0; } catch { b = 0; }
      box.innerHTML = `<div class="yt-book"><section class="yt-page left" aria-hidden="true"></section><section class="yt-page right" aria-hidden="true"></section><div class="yt-ask" role="group" aria-label="屋台の手伝い"><small>ミニゲーム帳</small><h2>串焼き屋の屋台</h2><div class="yt-says"><span class="face" aria-hidden="true"></span><p><b>オットー</b>手伝っていくか？</p></div><p class="yt-rule">6人のお客さんに、注文どおりの串を渡す。早く渡すほど点が高い。</p>${b ? `<p class="yt-bestline">いちばんの記録 ${b}点 <em class="yt-rank r${stallTier(b)}">${esc(stallRank(b))}</em></p>` : ''}<div class="yt-askrow"><button type="button" class="yt-btn ready" data-y="start">手伝う</button><button type="button" class="yt-btn" data-y="later">また今度</button></div></div></div>`;
      /** @type {HTMLElement|null} */ (box.querySelector('[data-y="start"]'))?.focus(); return; }
    { const t = S.msg || (ended ? '全部渡せた' : guide(S)); if (live.textContent !== t) live.textContent = t; }
    const g = guide(S), cue = cueOf(S), c = handCount(S);
    const cueC = (/** @type {string} */ k) => (cue === k ? ' cue' : '');
    const seats = S.seats.map((oi, i) => {
      const o = S.orders[oi], ok = matches(S, i);
      return `<button type="button" class="yt-cust${ok ? ' ok' : ''}${i === 0 ? cueC('seat') : ''}" data-seat="${i}" aria-label="${esc(orderText(o))}のお客さんに渡す"><img class="yt-face" src="${IMG}${CUSTOMERS[oi % CUSTOMERS.length]}.webp" alt=""><span class="yt-bubble">${oi === 0 ? `<span class="yt-call">「${esc(FIRST_CALL)}」</span>` : ''}<span class="yt-want">${o.map((x) => `<span class="yt-wi ${x.flavor}">${stick(x.meat, x.flavor)}<i>${MEAT_NAME[x.meat]}</i></span>`).join('')}</span><b>${esc(orderText(o))}</b></span></button>`;
    }).join('') + (S.served >= GUIDED && !S.done ? '<div class="yt-cust empty" aria-hidden="true">……</div>'.repeat(Math.max(0, SEATS - S.seats.length)) : ''); /* 空いた席は点線の「……」（串焼きの注文帳と同じ。2026-12-05 743-2） */
    /* 右の頁（2026-12-05 743-3）：上は串焼きと同じ焼き台の絵。左半分に豚、右半分に鳥の串がたまる。その下に肉の札（肉の絵＋「豚を取る」）を押して取る */
    const grill = MEATS.map((m) => `<button type="button" class="yt-gr yt-bin ${m}${cueC(m)}" data-y="${m}" aria-label="${MEAT_NAME[m]}を取る（${S.stock[m]}本）"${S.stock[m] ? '' : ' aria-disabled="true"'}>${[...Array(STOCK_MAX)].map((_, k) => (k < S.stock[m] ? stick(m, null).replace('yt-stick', 'yt-stick' + (grown === m && k === S.stock[m] - 1 ? ' new' : '')) : '<span class="yt-stick empty"></span>')).join('')}<i class="yt-grl">${MEAT_NAME[m]} ${S.stock[m]}</i></button>`).join(''); /* 焼き台の串そのものを押して取る（2026-12-05 サニー「ボタンじゃなくて、もうそのものをタッチする形式にしてほしい」） */
    const hand = S.hand.map((k, i) => `<button type="button" class="yt-sk${k.flavor ? ' ' + k.flavor : ''}${i === S.sel ? ' sel' : ''}" data-sk="${i}" aria-label="${MEAT_NAME[k.meat]}の${k.flavor ? FLAVOR_NAME[k.flavor] : '味なし'}の串">${stick(k.meat, k.flavor)}<em${k.flavor ? '' : ' class="none"'}>${MEAT_NAME[k.meat]}・${k.flavor ? FLAVOR_NAME[k.flavor] : '味なし'}</em></button>`).join('') || '<p class="yt-empty">手元：まだ無い</p>';
    box.innerHTML = `<div class="yt-book">
      <section class="yt-page left"><h2>注文帳 <small>${S.served}／${S.orders.length}</small>${canQuit && !ended ? '<button type="button" class="yt-quit" data-y="quit">やめる</button>' : ''}<span class="yt-score" aria-label="点数 ${S.score}点"><b>${S.score}</b>点</span><span class="yt-pips" aria-hidden="true">${S.orders.map((_, i) => `<i class="${i < S.served ? 'done' : ''}"></i>`).join('')}</span></h2>
        <div class="yt-queue">${ended ? `<div class="yt-all" aria-label="渡したお客さん">${S.orders.map((q, i) => `<span style="animation-delay:${i * 0.12}s"><img class="yt-face" src="${IMG}${CUSTOMERS[i % CUSTOMERS.length]}.webp" alt=""><img class="yt-note" src="assets/ui/balloon_note.webp" alt=""><b class="yt-got" role="img" aria-label="${esc(orderText(q))}">${q.map((x) => stick(x.meat, x.flavor)).join('')}</b></span>`).join('')}</div>` : seats}</div>
        ${ended || g ? '' : '<p class="yt-tip">注文に合う串がそろったら、そのお客さんを押す</p>'}</section>
      <section class="yt-page right${ended ? ' over' : ''}">
        <div class="yt-grill">${grill}</div><div class="yt-refill" aria-hidden="true"><i style="width:${Math.round(refillRate(S) * 100)}%"></i></div>
        <div class="yt-hand${shake ? ' shake' : ''}" aria-label="手元">${hand}</div>
        <div class="yt-count">${c.total ? `手元 ${c.total}本${c.sauce ? `・タレ${c.sauce}` : ''}${c.salt ? `・塩${c.salt}` : ''}${c.plain ? `・味なし${c.plain}` : ''}` : '&nbsp;'}</div>
        <div class="yt-row">
          <!-- タレのつぼ・塩の小皿は美術室の絵（pixel/元絵/屋台_タレと塩_v01、2026-12-05） --><button type="button" data-y="sauce" class="yt-obj sauce${cueC('sauce')}" aria-label="タレを付ける"><img class="yt-fl" src="assets/mini/kushiyaki/sauce_pot.webp" alt=""><i>タレ</i></button>
          <button type="button" data-y="salt" class="yt-obj salt${cueC('salt')}" aria-label="塩を付ける"><img class="yt-fl" src="assets/mini/kushiyaki/salt_dish.webp" alt=""><i>塩</i></button>
          <button type="button" data-y="back" class="yt-btn back${cueC('back')}"${S.hand.length ? '' : ' disabled'}>戻す</button>
        </div>
      </section>
      ${S.msg ? `<p class="yt-why" role="alert">${esc(S.msg)}</p>` : ''}
      ${g || ended ? `<div class="yt-elze"><span class="face" aria-hidden="true"></span><p><b>エルゼ</b>${esc(ended ? '全部渡せた！　ありがとう、助かったよ' : g)}</p></div>` : ''}
      ${ended ? `<div class="yt-result" role="status"><small>屋台の手伝い</small><b class="yt-total">${S.score}<i>点</i></b><em class="yt-rank r${stallTier(S.score)}">${esc(stallRank(S.score))}</em><p>${newBest ? '<span class="yt-new">いちばんの記録！</span>' : best ? `いちばんの記録 ${best}点` : ''}${S.mistakes ? `　まちがい ${S.mistakes}回` : '　まちがいなし'}</p></div>` : ''}
      ${ended ? '<button type="button" data-y="close" class="yt-btn serve ready yt-close cue">おわる</button>' : ''}
    </div>`;
  }
  function act(/** @type {string} */ k, /** @type {number} */ seat = -1) {
    if (asking) { if (performance.now() - askedAt < 600) return; /* 会話の連打で、読まないうちに始まらない（779-765） */ if (k === 'start') { asking = false; play('sfx.ui.select'); begin(); } else if (k === 'later') { asking = false; close(); } return; }
    if (ended) { if (k === 'close') close(); return; }
    if (k === 'quit') { if (canQuit) { play('sfx.ui.select'); close(); } return; }
    shake = '';
    const who = seat >= 0 ? CUSTOMERS[S.seats[seat] % CUSTOMERS.length] : '';
    const r = k === 'pork' || k === 'chicken' ? take(S, k) : k === 'sauce' ? flavor(S, 'sauce') : k === 'salt' ? flavor(S, 'salt') : k === 'back' ? putBack(S) : k === 'seat' ? serve(S, seat) : false;
    /* 効果音は焼き台ゲームと同じ物（取る・タレ・塩・渡す・まちがい・終わり。2026-12-05 サニー「効果音などもたくさん使ってほしい」） */
    if (!r && S.msg) { shake = '1'; play('sfx.mini.miss'); } else if (r) play(k === 'seat' ? 'sfx.mini.serve' : k === 'sauce' ? 'sfx.mini.tare' : k === 'salt' ? 'sfx.mini.salt' : k === 'back' ? 'sfx.ui.select' : 'sfx.mini.take');
    if (S.done) { ended = true; stop(); setTimeout(() => play('sfx.mini.end'), 500); try { best = Number(store?.getItem(YATAI_BEST) || 0) || 0; } catch { best = 0; } newBest = S.score > best; if (newBest) { best = S.score; try { store?.setItem(YATAI_BEST, String(S.score)); } catch { /* 覚えられなくても遊べる */ } } }
    draw();
    if (r && k === 'seat' && !ended) thanks(who, seat); /* 最後の人は、終わりの頁に6人ならんで出る。注文の札がもう無いので、去る絵が「注文帳」の字に重なっていた（779-764） */
    if (!r && S.msg) { const w = box.querySelector('.yt-why'), m0 = S.msg; clearTimeout(whyT); whyT = setTimeout(() => { if (S.msg === m0) { S.msg = ''; w?.classList.add('out'); setTimeout(() => w?.remove(), 500); } }, 3000); } /* まちがいの理由は3秒で消す */
  }
  /** 渡せた時：受け取ったお客さんが、音符の吹き出しを出して左へ去る（0.9秒） @param {string} who @param {number} seat */
  function thanks(who, seat) {
    const pg = box.querySelector('.yt-page.left'); if (!pg || !who) return;
    const el = document.createElement('div'); el.className = 'yt-thanks'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<img class="yt-face" src="${IMG}${who}.webp" alt=""><img class="yt-note" src="assets/ui/balloon_note.webp" alt="">${S.gain ? `<b class="yt-gain">+${S.gain.stick + S.gain.speed}${S.gain.speed >= 100 ? '<small>はやい！</small>' : ''}</b>` : ''}`;
    const f = /** @type {HTMLElement|null} */ (pg.querySelectorAll('.yt-cust')[seat] || pg.querySelector('.yt-cust'));
    if (f) { el.style.left = f.offsetLeft - 4 + 'px'; el.style.top = f.offsetTop - 4 + 'px'; el.style.width = f.offsetWidth + 8 + 'px'; el.style.height = f.offsetHeight + 8 + 'px'; }
    pg.append(el); setTimeout(() => el.remove(), 950);
  }
  /* 押しているあいだは、焼けても描き直さない（779-762）。押した相手が描き直しで消えると、ブラウザが click を出さず、3.5 秒ごとに「押したのに何も起きない」ことがあった。離して click が済んでから描く */
  let pressed = false, redraw = false, askedAt = 0;
  box.addEventListener('pointerdown', () => { if (cur) { cur = ''; showCur(); } /* 指やマウスで押したら、カーソルは消す */ pressed = true; dragEnd = -1e9; /* 新しく押したら、引いた直後の見張りは終わり */ }, true);
  for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, () => { if (!pressed) return; pressed = false; setTimeout(() => { if (redraw && !pressed && !box.hidden && !asking && !ended) draw(); if (!pressed) redraw = false; }, 0); }, true);
  /* 焼き台：時間で串がたまる。たまった時だけ描き直し、焼けるまでの棒はその場で伸ばす */
  function loop() {
    const now = performance.now(), dt = Math.min(1000, now - last); last = now;
    sizzle(true); /* 焼き台のじゅーっという音（読み終わるまで毎回試す。2026-12-05 サニー「じゅーって焼ける音あったよね」） */
    const before = { ...S.stock };
    if (tick(S, dt)) { grown = MEATS.find((m) => S.stock[m] > before[m]) || ''; play(grillPut()); if (pressed) redraw = true; else draw(); grown = ''; } /* 1本焼けた音（強弱3種からどれか） */
    popT -= dt; if (popT <= 0) { popT = 3000 + Math.random() * 5000; play('sfx.mini.charcoal-pop'); } /* 炭がときどき「ぱちっ」 */
    const bar = /** @type {HTMLElement|null} */ (box.querySelector('.yt-refill i')); if (bar) bar.style.width = Math.round(refillRate(S) * 100) + '%';
  }
  const sizzle = makeSizzle(sound, () => 'sfx.mini.grill.loop');
  function stop() { clearInterval(timer); timer = 0; sizzle(false); }
  /* 指やマウスで引っぱっても遊べる（2026-12-10 サニー「できた商品を客へドラッグする人もいました」「串焼きだいから下へ持ってきたり」）：
     焼き台の串を下へ引く＝取る。手元の串をお客さんへ＝その串を選んで渡す、タレ・塩へ＝その串に味。タレ・塩を手元の串へ＝その串に味。押すだけの遊び方はそのまま */
  let drag = /** @type {null|{kind:string, k:string, sk:number, x:number, y:number, id:number, ghost:HTMLElement|null}} */ (null), dragEnd = -1e9;
  box.addEventListener('pointerdown', (e) => {
    if (asking || ended || drag) return;
    const b = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest('.yt-gr[data-y],[data-sk],.yt-obj[data-y]')); if (!b) return;
    const sk = b.dataset.sk != null ? Number(b.dataset.sk) : -1, k = String(b.dataset.y || '');
    if (sk < 0 && b.classList.contains('yt-gr') && !S.stock[/** @type {'pork'|'chicken'} */ (k)]) return;
    drag = { kind: sk >= 0 ? 'hand' : b.classList.contains('yt-gr') ? 'grill' : 'flavor', k, sk, x: e.clientX, y: e.clientY, id: e.pointerId, ghost: null };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12) return;
      const g = document.createElement('div'); g.className = 'yt-ghost'; g.setAttribute('aria-hidden', 'true');
      const h = drag.kind === 'hand' ? S.hand[drag.sk] : null;
      g.innerHTML = drag.kind === 'flavor' ? `<img src="assets/mini/kushiyaki/${drag.k === 'sauce' ? 'sauce_pot' : 'salt_dish'}.webp" alt="">` : stick(h ? h.meat : drag.k, h ? h.flavor : null);
      document.body.append(g); drag.ghost = g;
    }
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  });
  const endDrag = (/** @type {PointerEvent} */ e, drop = true) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; if (!d.ghost) return; // 動かしていなければ、ふつうの「押す」
    d.ghost.remove(); dragEnd = performance.now(); if (!drop) return;
    const at = /** @type {HTMLElement|null} */ (document.elementFromPoint(e.clientX, e.clientY)), on = (/** @type {string} */ q) => /** @type {HTMLElement|null} */ (at?.closest(q) || null);
    const seat = on('[data-seat]'), hs = on('[data-sk]'), fl = on('.yt-obj[data-y]');
    if (d.kind === 'grill') { if (!on('.yt-gr')) act(d.k); return; } // 焼き台の外（手元・下のほう）へ引いたら取る
    if (d.kind === 'hand') {
      if (d.sk >= S.hand.length) return; select(S, d.sk);
      if (seat) act('seat', Number(seat.dataset.seat)); else if (fl) act(String(fl.dataset.y)); else draw();
      return;
    }
    if (d.kind === 'flavor' && hs) { select(S, Number(hs.dataset.sk)); act(d.k); }
  };
  box.addEventListener('dragstart', (e) => e.preventDefault()); // マウスで引くと、ブラウザが串の絵そのものを持ち上げて、引っぱりが止まった
  window.addEventListener('pointerup', (e) => endDrag(e)); window.addEventListener('pointercancel', (e) => endDrag(e, false));
  box.addEventListener('click', (e) => {
    { const late = performance.now() - dragEnd < 80; dragEnd = -1e9; if (late) { e.stopPropagation(); return; } } // 引いて離した時にすぐ来る click 1回だけ無視（300 では、引いた直後にお客さんを押しても効かなかった。779-762）
    const t = /** @type {HTMLElement} */ (e.target); const b = /** @type {HTMLElement|null} */ (t.closest('[data-y],[data-sk],[data-seat]')); if (!b || /** @type {HTMLButtonElement} */ (b).disabled) return;
    e.stopPropagation();
    if (b.dataset.sk != null) { select(S, Number(b.dataset.sk)); play('sfx.ui.select'); draw(); return; }
    if (b.dataset.seat != null) { act('seat', Number(b.dataset.seat)); return; }
    act(String(b.dataset.y));
  });
  window.addEventListener('keydown', (e) => { /* キーでも（PC）：1 豚・2 鳥・3 タレ・4 塩・5 戻す、7・8・9 で上から1・2・3人目に渡す。矢印で選んで Enter でも */
    if (box.hidden) return; e.stopPropagation();
    if (asking) { if (e.key === 'Escape') { e.preventDefault(); act('later'); } else if (!e.repeat) arrowNav(box, e); return; } /* 選ぶ頁では数字キーを使わない。矢印と Enter（パッドの A は、ブラウザがボタンを押してくれないので、ここで受ける。779-798） */
    if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) act(ended ? 'close' : 'quit'); return; }
    const m = /** @type {Record<string, string>} */ ({ 1: 'pork', 2: 'chicken', 3: 'sauce', 4: 'salt', 5: 'back' })[e.key];
    if (m) { e.preventDefault(); act(m); return; }
    const sIdx = ({ 7: 0, 8: 1, 9: 2 })[/** @type {'7'|'8'|'9'} */ (e.key)];
    if (sIdx != null) { e.preventDefault(); if (sIdx < S.seats.length) act('seat', sIdx); return; }
    if ((e.key === 'Enter' || e.key === ' ') && ended) { e.preventDefault(); close(); return; }
    const ak = arrowKey(e);
    if (ak.startsWith('Arrow')) { e.preventDefault(); if (!ended) moveCur(ak); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (e.repeat) return; if (!cur) { moveCur('ArrowDown'); return; } const b = targets().find((x) => nameOf(x) === cur); if (!b) return; /* 会話の続きで押した最初の1回は、カーソルを出すだけ */
      const t = cur.split(':'); if (t[0] === 'sk') { select(S, Number(t[1])); play('sfx.ui.select'); draw(); } else if (t[0] === 'seat') act('seat', Number(t[1])); else act(t[1]); }
  }, true);
  /** @param {{ ask?: boolean, quit?: boolean }} [opt] ask：はじめに「手伝う／また今度」を選ぶ（オットーの再プレイ） quit：途中でやめられる（物語ではじめて手伝う時だけ、付けない。前は本棚から始めても、6人に渡すまで出られなかった。779-794） */
  function open(opt = {}) { asking = !!opt.ask; canQuit = !!(opt.quit || opt.ask); askedAt = performance.now(); try { /** @type {any} */ (sound)?.preload?.('sfx.mini.'); } catch { /* 読めなくても遊べる */ } /* 屋台の音は開いた時に読む（前は串焼き屋を先に開かないと鳴らなかった。2026-12-05） */ S = newStall(); ended = false; shake = ''; box.hidden = false; stop(); if (asking) { draw(); return; } begin(); }
  function begin() { S = newStall(); ended = false; cur = ''; draw(); last = performance.now(); stop(); timer = window.setInterval(loop, 100); }
  function close() { stop(); box.hidden = true; live.textContent = ''; onDone(); }
  return { open, isOpen: () => !box.hidden, state: () => S };
}
