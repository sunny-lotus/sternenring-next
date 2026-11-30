// @ts-check
// 串焼き屋の手伝い（2026-12-01 第1章 v02「2．交流」のミニゲーム。サニー「第1章の全体決めました！それで自動で進めて欲しい」）：
// エルゼと注文を確かめ、包みを客へ渡す。最初の一回はエルゼと一緒に練習（正しい包みが光る）、そのあと数組を接客する。
// 取り違えても渡し直せる（減点なし・時間制限なし）。成績で物語を止めない。報酬の数値・価格は決めない（v02 で未決）。
// 会話の行に { mini: 'kushiyaki' } があると開き、終わると会話の次の行へ進む（src/main.js）。ゲームの画面の上に重ね、開いているあいだはキーと指をゲームに渡さない。
// 操作：包みを押す（キーは 1・2・3）。provisional（操作・客の数・言葉は Claude の仮。言葉は v02 のエルゼ・ナハトの台詞を使う）

/** 客の注文（本数と言い方）。はじめの1組は練習 */
export const ORDERS = [
  { n: 2, say: '二本の包みを、そっちのお客さんにお願い', who: 'エルゼ', practice: true },
  { n: 3, say: '三本ちょうだい！', who: 'お客さん' },
  { n: 1, say: '一本だけ、お願いします', who: 'お客さん' },
  { n: 2, say: '二本ください。熱いうちに食べたくて', who: 'お客さん' },
  { n: 3, say: 'うちの分、三本ね', who: 'お客さん' },
];
/** 取り違えたときの客の言葉（減点なし） @param {number} n */
export const wrongSay = (n) => `あれ、${['', '一', '二', '三'][n]}本だよ`;
/** 終わりのエルゼのひとこと（2026-12-01 通しで直した：はじめての回は物語の途中なので「まだ続く」言葉に。台本のすぐあとの「助かった」と重ならないように。章のあとの再プレイは「助かった」） @param {boolean} again */
export const endSay = (again) => (again ? '助かった。みんなに渡せたよ' : 'いい調子。このまま一緒に回そう');

/**
 * 進み方（描画に依存しない。テスト用）
 * @param {number} at いまの客（0から）
 * @param {number} pick 渡した包みの本数
 * @returns {{ ok: boolean, next: number, done: boolean }}
 */
export function serve(at, pick) {
  const o = ORDERS[at]; if (!o) return { ok: false, next: at, done: true };
  if (pick !== o.n) return { ok: false, next: at, done: false };
  return { ok: true, next: at + 1, done: at + 1 >= ORDERS.length };
}

/** @param {{ onDone: () => void, sound?: { play: (k: string) => void } }} o */
export function createKushiyaki({ onDone, sound }) {
  const box = document.createElement('div'); box.id = 'kushi'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '串焼き屋の手伝い');
  document.body.append(box);
  let at = 0, say = '', sayWho = '', ok = '', done = false, asking = false, again = false; /* ok：いま渡せたときのひとこと。asking：再プレイのはじめの「手伝う／また今度」 */
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  /** 包みの絵（紙に包んだ串の本数を、串の頭の数で見せる） @param {number} n */
  const pack = (n) => `<svg viewBox="0 0 80 60" aria-hidden="true"><path d="M8,30 L72,22 L74,46 L10,52 Z" fill="#efe1c2" stroke="#7a5a36" stroke-width="2"/>` +
    Array.from({ length: n }, (_, i) => { const x = 22 + i * 16; return `<line x1="${x}" y1="34" x2="${x + 6}" y2="6" stroke="#8a6a3a" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="${x + 4}" cy="16" rx="5" ry="7" fill="#9a4f2a" stroke="#5a2e16" stroke-width="1.2"/>`; }).join('') + '</svg>';
  function draw() {
    if (asking) { box.innerHTML = `<div class="ks-card"><h2>串焼き屋の手伝い</h2><p class="ks-line"><b>オットー</b>「手伝っていくか？」</p><p class="ks-rest">はじめの一組は、エルゼと一緒に。何度でも手伝える。</p><div class="ks-foot"><button type="button" class="go" data-ks="start">手伝う</button> <button type="button" data-ks="end">また今度</button></div></div>`; return; }
    const o = ORDERS[at];
    if (done || !o) {
      box.innerHTML = `<div class="ks-card"><h2>串焼き屋の手伝い</h2><p class="ks-line"><b>エルゼ</b>「${endSay(again)}」</p><p class="ks-rest">${ORDERS.length}組のお客さんに、包みを渡した。</p><div class="ks-foot"><button type="button" class="go" data-ks="end">${again ? 'おわる' : 'つづける'}</button></div></div>`;
      return;
    }
    const served = at, rest = ORDERS.length - at;
    box.innerHTML = `<div class="ks-card"><h2>串焼き屋の手伝い <small>${o.practice ? '練習（エルゼと一緒に）' : `${served}組目（全${ORDERS.length - 1}組）`}</small></h2>` +
      (ok ? `<p class="ks-ok">ナハト「はい、お待たせ」　${esc(ok)}</p>` : '') + `<p class="ks-line"><b>${esc(o.who)}</b>「${esc(o.say)}」</p>` +
      (say ? `<p class="ks-say"><b>${esc(sayWho)}</b>「${esc(say)}」</p>` : (o.practice ? '<p class="ks-rest">光っている包みを、お客さんに渡そう。</p>' : '<p class="ks-rest">注文に合う包みを選んで渡そう。</p>')) +
      `<div class="ks-packs">${[1, 2, 3].map((n) => `<button type="button" class="ks-pack${o.practice && n === o.n ? ' hint' : ''}" data-pack="${n}" aria-label="${n}本の包み">${pack(n)}<span>${['', '一', '二', '三'][n]}本</span></button>`).join('')}</div>` +
      `<p class="ks-keys"><span class="ks-k">キー：1・2・3 で包みを渡す　</span>のこり ${rest} 組</p></div>`;
  }
  function pick(/** @type {number} */ n) {
    if (done) return;
    const o = ORDERS[at], r = serve(at, n);
    if (!r.ok) { say = wrongSay(o.n); sayWho = o.practice ? 'エルゼ' : 'お客さん'; ok = ''; draw(); return; } /* 取り違え：渡し直せる（減点なし） */
    ok = o.practice ? 'エルゼ「その調子」' : 'お客さん「ありがとう！」'; say = ''; at = r.next; done = r.done;
    sound?.play('sfx.page.turn02'); draw();
  }
  box.addEventListener('click', (e) => {
    const t = /** @type {Element} */ (e.target), b = t.closest('[data-pack]');
    if (b) { pick(Number(b.getAttribute('data-pack'))); return; }
    if (t.closest('[data-ks="start"]')) { asking = false; draw(); return; }
    if (t.closest('[data-ks="end"]')) close();
  });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (box.hidden) return; e.stopPropagation(); if (e.repeat) return;
    if (asking) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); asking = false; draw(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } return; }
    if (/^[1-3]$/.test(e.key)) { e.preventDefault(); pick(Number(e.key)); }
    else if ((e.key === 'Enter' || e.key === ' ') && done) { e.preventDefault(); close(); }
  }, true);
  function open(/** @type {{ ask?: boolean }} */ opt = {}) { at = 0; say = ''; ok = ''; done = false; asking = !!opt.ask; again = !!opt.ask; box.hidden = false; draw(); }
  function close() { box.hidden = true; onDone(); }
  return { open, isOpen: () => !box.hidden };
}
