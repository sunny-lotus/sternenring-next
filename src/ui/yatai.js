// @ts-check
// 屋台の手伝い（物語用の画面。2026-12-02 orders/DEV-CH1-OPENING-STALL-20261202）。決まりは src/core/stall-serve.js。
// 開いた本の見開き：左の頁＝並んだお客さん（先頭の注文を大きく出したまま）、右の頁＝焼けた串の台・手元・味（タレ／塩）・戻す・紙を巻く・エルゼに渡す（エルゼが先頭の客へ）。
// 役割（2026-12-02 作者「つつむのがナハトわたすのはエルゼ」）：取る・味・紙巻き＝ナハト、客へ渡すのはエルゼ。
// タップ／クリックだけ（ドラッグなし）。時間切れなし。最初の3注文はエルゼが次の手を案内する。まちがいは短い理由を出し、客列は飛ばさない。
// 会話の行に { mini: 'yatai' } があると開き、6注文を渡し終えると閉じて会話の次の行へ（src/main.js）。本棚の焼き台ゲーム（kushiyaki）は別のまま。
// 手元の串の絵：美術室の紙巻き串焼き6枚（2026-12-02 ART-STALL-WRAPPED-SKEWERS-20261202。味なし・タレ・塩 × 紙なし・紙あり。tools/copy-stall-skewers.py）。
import { newStall, take, select, flavor, putBack, wrap, serve, guide, front, orderText, handCount, FLAVOR_NAME, GUIDED, FIRST_CALL } from '../core/stall-serve.js';

const IMG = 'assets/mini/kushiyaki/';
const CUSTOMERS = ['customer_regular_01', 'customer_regular_02', 'customer_regular_03', 'customer_regular_02', 'customer_regular_01', 'customer_regular_03'];

/** @param {{ onDone: () => void, sound?: { play: (k: string) => void } }} o */
export function createYatai({ onDone, sound }) {
  const box = document.createElement('div'); box.id = 'yatai'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '屋台の手伝い');
  document.body.append(box);
  /* 読み上げ用（画面には出さない）：まちがいの理由・エルゼの案内・渡した数を、書きかわるたびに読む。box は描くたびに作り直すので、外に一つ置く（2026-12-03） */
  const live = document.createElement('div'); live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'; document.body.append(live);
  /** @type {ReturnType<typeof newStall>} */ let S = newStall();
  let ended = false, shake = '', popWrap = false, whyT = 0;
  const play = (/** @type {string} */ k) => { try { sound?.play(k); } catch { /* 音が無くてもよい */ } };
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  const icons = (/** @type {{sauce:number,salt:number}} */ o) => [...Array(o.sauce)].map(() => '<i class="chip sauce">タレ</i>').join('') + [...Array(o.salt)].map(() => '<i class="chip salt">塩</i>').join(''); /* 一本ずつの札（タレ＝茶・塩＝白）。味の絵 flavor_*.webp は小さな粒の絵で、札には向かなかった */

  function draw() {
    { const o0 = front(S), t = S.msg || (ended ? '全部渡せた' : guide(S)) || (o0 ? '注文は' + orderText(o0) : ''); if (live.textContent !== t) live.textContent = t; }
    const o = front(S), c = handCount(S), g = guide(S);
    const queue = S.orders.slice(S.at, S.at + (S.at < GUIDED ? 2 : 3)) /* エルゼの案内（左の頁の下）が無い間は、並ぶお客さんを3人まで（2026-12-03） */.map((q, i) => `<div class="yt-cust${i === 0 ? ' front' : ''}"><img class="yt-face" src="${IMG}${CUSTOMERS[(S.at + i) % CUSTOMERS.length]}.webp" alt="お客さん"><div class="yt-bubble">${i === 0 ? `${S.at === 0 && q.salt === 1 && !q.sauce ? `<span class="yt-call">「${esc(FIRST_CALL)}」</span>` : ''}<b>${esc(orderText(q))}</b><span class="yt-ico">${icons(q)}</span>` : `<small>${esc(orderText(q))}</small>`}</div></div>`).join('');
    const hand = S.hand.map((k, i) => `<button type="button" class="yt-sk${k.flavor ? ' ' + k.flavor : ''}${i === S.sel && !S.wrapped ? ' sel' : ''}${S.wrapped ? ' wrapped' : ''}${S.wrapped && popWrap ? ' pop' : ''}" data-sk="${i}" aria-label="${k.flavor ? FLAVOR_NAME[k.flavor] : '味なし'}の串"><img src="${IMG}stall_skewer_${k.flavor || 'plain'}_${S.wrapped ? 'paper' : 'no_paper'}.webp" alt="">${k.flavor ? `<em>${FLAVOR_NAME[k.flavor]}</em>` : '<em class="none">味なし</em>'}</button>`).join('') + (o && !ended ? '<button type="button" class="yt-sk ghost" data-y="take" aria-label="ここに串を取る"></button>'.repeat(Math.max(0, o.sauce + o.salt - S.hand.length)) : '') || '<p class="yt-empty">手元：まだ無い</p>'; /* あと何本取るかを、点線の空き枠で。枠を押しても串を取れる（2026-12-03） */
    const ok = !!o && c.total === o.sauce + o.salt && !c.plain && c.sauce === o.sauce;
    const cue = (/** @type {string} */ k) => (S.at < GUIDED && !S.done && cueOf() === k ? ' cue' : '');
    box.innerHTML = `<div class="yt-book">
      <section class="yt-page left"><h2>屋台の手伝い <small>${S.served}／${S.orders.length}</small><span class="yt-pips" aria-hidden="true">${S.orders.map((_, i) => `<i class="${i < S.served ? 'done' : i === S.served ? 'now' : ''}"></i>`).join('')}</span></h2><div class="yt-queue">${ended ? `<div class="yt-all" aria-label="渡したお客さん">${S.orders.map((q, i) => `<span style="animation-delay:${i * 0.12}s"><img class="yt-face" src="${IMG}${CUSTOMERS[i % CUSTOMERS.length]}.webp" alt=""><img class="yt-note" src="assets/ui/balloon_note.webp" alt=""><small>${esc(orderText(q))}</small></span>`).join('')}</div>` : queue}</div></section>
      <section class="yt-page right${ended ? ' over' : ''}">
        <div class="yt-tray"><img src="${IMG}serving_board.webp" alt=""><button type="button" data-y="take" class="yt-btn take${cue('take')}">串を取る</button></div>
        <div class="yt-hand${shake ? ' shake' : ''}" aria-label="手元">${hand}</div>
        <div class="yt-count">手元 ${c.total}本${o ? `（注文 ${o.sauce + o.salt}本）` : ''}${c.sauce ? `・タレ${c.sauce}` : ''}${c.salt ? `・塩${c.salt}` : ''}${c.plain ? `・味なし${c.plain}` : ''}</div>
        <div class="yt-row">
          <button type="button" data-y="sauce" class="yt-btn flav sauce${cue('flavor')}"${S.wrapped ? ' disabled' : ''}><i class="chip sauce" aria-hidden="true"></i>タレ</button>
          <button type="button" data-y="salt" class="yt-btn flav salt${cue('flavor')}"${S.wrapped ? ' disabled' : ''}><i class="chip salt" aria-hidden="true"></i>塩</button>
          <button type="button" data-y="back" class="yt-btn back${cue('back')}"${S.wrapped || !S.hand.length ? ' disabled' : ''}>戻す</button>
        </div>
        <div class="yt-row">
          <button type="button" data-y="wrap" class="yt-btn wrap${ok && !S.wrapped ? ' ready' : ''}${cue('wrap')}"${S.wrapped ? ' disabled' : ''}>持ち手に紙を巻く</button>
          <button type="button" data-y="serve" class="yt-btn serve${S.wrapped ? ' ready' : ''}${cue('serve')}">エルゼに渡す</button>
        </div>
      </section>
      ${S.msg ? `<p class="yt-why" role="alert">${esc(S.msg)}</p>` : ''}
      ${g || ended ? `<div class="yt-elze"><span class="face" aria-hidden="true"></span><p><b>エルゼ</b>${esc(ended ? '全部渡せた！　ありがとう、助かったよ' : g)}</p></div>` : ''}
      ${ended ? '<button type="button" data-y="close" class="yt-btn serve ready yt-close cue">おわる</button>' : ''}
    </div>`;
  }
  /** 見本の間、次に押す所（エルゼの案内と同じ順） */
  function cueOf() {
    const o = front(S); if (!o) return ''; const c = handCount(S), want = o.sauce + o.salt;
    if (S.wrapped) return 'serve'; if (c.total < want) return 'take'; if (c.total > want) return 'back'; if (c.plain || c.sauce !== o.sauce) return 'flavor'; return 'wrap';
  }
  function act(/** @type {string} */ k) {
    if (ended) { if (k === 'close') close(); return; }
    shake = ''; popWrap = false;
    const who = CUSTOMERS[S.at % CUSTOMERS.length];
    const r = k === 'take' ? take(S) : k === 'sauce' ? flavor(S, 'sauce') : k === 'salt' ? flavor(S, 'salt') : k === 'back' ? putBack(S) : k === 'wrap' ? wrap(S) : k === 'serve' ? serve(S) : false;
    if (!r && S.msg) { shake = '1'; play('sfx.ui.cancel'); } else if (r) play(k === 'serve' ? 'sfx.ui.confirm' : 'sfx.ui.select');
    if (S.done) ended = true;
    if (r && k === 'wrap') popWrap = true; /* 巻けた時、串が順にぽんとはねる（2026-12-03） */
    draw();
    if (r && k === 'serve') thanks(who);
    if (!r && S.msg) { const w = box.querySelector('.yt-why'), m0 = S.msg; clearTimeout(whyT); whyT = setTimeout(() => { if (S.msg === m0) { S.msg = ''; w?.classList.add('out'); setTimeout(() => w?.remove(), 500); } }, 3000); } /* まちがいの理由は3秒で消す（2026-12-03。前は次に押すまで残った） */
  }
  /** 渡せた時：受け取ったお客さんが、音符の吹き出しを出して左へ去る（0.9秒。言葉は足さない。2026-12-02） @param {string} who */
  function thanks(who) {
    const pg = box.querySelector('.yt-page.left'); if (!pg) return;
    const el = document.createElement('div'); el.className = 'yt-thanks'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<img class="yt-face" src="${IMG}${who}.webp" alt=""><img class="yt-note" src="assets/ui/balloon_note.webp" alt="">`;
    const f = /** @type {HTMLElement|null} */ (pg.querySelector('.yt-cust.front')); /* 新しい先頭のお客さんの場所に重ねる（画面の大きさで位置が変わる） */
    if (f) { el.style.left = f.offsetLeft - 4 + 'px'; el.style.top = f.offsetTop - 4 + 'px'; el.style.width = f.offsetWidth + 8 + 'px'; el.style.height = f.offsetHeight + 8 + 'px'; const fi = /** @type {HTMLElement|null} */ (f.querySelector('.yt-face')); const im = /** @type {HTMLElement|null} */ (el.querySelector('.yt-face')); if (fi && im) { im.style.width = fi.offsetWidth + 'px'; im.style.height = fi.offsetHeight + 'px'; } }
    pg.append(el); setTimeout(() => el.remove(), 950);
  }
  box.addEventListener('click', (e) => {
    const t = /** @type {HTMLElement} */ (e.target); const b = /** @type {HTMLElement|null} */ (t.closest('[data-y],[data-sk]')); if (!b || /** @type {HTMLButtonElement} */ (b).disabled) return;
    e.stopPropagation();
    if (b.dataset.sk != null) { if (!S.wrapped) { select(S, Number(b.dataset.sk)); play('sfx.ui.select'); draw(); } return; }
    act(String(b.dataset.y));
  });
  window.addEventListener('keydown', (e) => { /* キーでも（PC）：1 取る・2 タレ・3 塩・4 戻す・5 巻く・6 渡す、←→で手元の串を選ぶ */
    if (box.hidden) return; e.stopPropagation();
    const m = /** @type {Record<string, string>} */ ({ 1: 'take', 2: 'sauce', 3: 'salt', 4: 'back', 5: 'wrap', 6: 'serve' })[e.key];
    if (m) { e.preventDefault(); act(m); return; }
    if ((e.key === 'Enter' || e.key === ' ') && ended) { e.preventDefault(); close(); return; }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && S.hand.length && !S.wrapped) { e.preventDefault(); select(S, (Math.max(0, S.sel) + (e.key === 'ArrowRight' ? 1 : S.hand.length - 1)) % S.hand.length); draw(); }
  }, true);
  function open() { S = newStall(); ended = false; shake = ''; box.hidden = false; draw(); }
  function close() { box.hidden = true; live.textContent = ''; onDone(); }
  return { open, isOpen: () => !box.hidden, state: () => S };
}
