// @ts-check
// ダンジョンの本（2026-12-31 サニー「ページを歩いていると、本がありその本を開いてみると左側が手記、右側入る画面」）。
// 左：手記。歩いた部屋だけが、本当の部屋の形で見取り図にかきこまれる。右：中の絵と「入る」。「入る」で絵へよっていき、画面いっぱいになると、そのまま部屋になる。
// 本の中身は data/dungeon-books.json（tools/gen-mori-maps.mjs・gen-cave-maps.mjs が作る）。
const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
const wob = (/** @type {number} */ n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) - 0.5; };

/** 部屋の形（rows の # でない所）のふちを、手でかいた線にする @param {string[]} rows @param {number} s 1マスの大きさ */
export function roomPath(rows, s) {
  const on = (/** @type {number} */ x, /** @type {number} */ y) => (rows[y]?.[x] ?? '#') !== '#', q = (/** @type {number} */ x, /** @type {number} */ y) => `${((x + wob(x * 7 + y * 13) * 0.22) * s).toFixed(1)} ${((y + wob(x * 11 + y * 5 + 3) * 0.22) * s).toFixed(1)}`;
  let fill = '', line = '';
  rows.forEach((r, y) => [...r].forEach((_, x) => { if (!on(x, y)) return; fill += `M${q(x, y)}L${q(x + 1, y)}L${q(x + 1, y + 1)}L${q(x, y + 1)}Z`;
    if (!on(x, y - 1)) line += `M${q(x, y)}L${q(x + 1, y)}`; if (!on(x, y + 1)) line += `M${q(x, y + 1)}L${q(x + 1, y + 1)}`; if (!on(x - 1, y)) line += `M${q(x, y)}L${q(x, y + 1)}`; if (!on(x + 1, y)) line += `M${q(x + 1, y)}L${q(x + 1, y + 1)}`; }));
  return { fill, line };
}
/** 手記の見取り図。行った部屋は形、その先でまだ行っていない部屋は点線の丸だけ @param {any} book @param {Record<string, any>} flags */
export function memoMap(book, flags) {
  const seen = (/** @type {string} */ id) => !!flags['visited.' + id], R = Object.fromEntries(book.rooms.map((/** @type {any} */ r) => [r.id, r])), first = book.rooms[0].id;
  const next = new Set(book.links.flatMap((/** @type {string[]} */ [a, b]) => [seen(a) && !seen(b) ? b : '', seen(b) && !seen(a) ? a : ''])); if (!seen(first)) next.add(first);
  const line = book.links.filter((/** @type {string[]} */ [a, b]) => seen(a) || seen(b)).map((/** @type {string[]} */ [a, b]) => { const p = R[a].at, q = R[b].at; return `<path d="M${p[0]} ${p[1]}Q${(p[0] + q[0]) / 2 + 5} ${(p[1] + q[1]) / 2 - 6} ${q[0]} ${q[1]}" stroke-dasharray="3 4" opacity=".65"/>`; }).join('');
  const rooms = book.rooms.filter((/** @type {any} */ r) => seen(r.id) || next.has(r.id)).map((/** @type {any} */ r) => { const [x, y] = r.at; if (!seen(r.id)) return `<circle cx="${x}" cy="${y}" r="13" fill="#ead6ac" stroke-dasharray="4 4" opacity=".8"/>`;
    const s = 4.4, p = roomPath(r.rows, s), w = r.rows[0].length * s, h = r.rows.length * s; return `<g transform="translate(${(x - w / 2).toFixed(1)} ${(y - h / 2).toFixed(1)})"><path d="${p.fill}" fill="#ead6ac" stroke="none"/><path d="${p.line}" stroke-width="1.8"/></g>`; }).join('');
  return `<svg class="db-map" viewBox="0 0 320 210" fill="none" stroke="#4a2f17" stroke-width="1.6" stroke-linecap="round" role="img" aria-label="歩いた所の見取り図">${line}${rooms}</svg>`;
}

/** @param {{ books: Record<string, any>, flags: () => Record<string, any>, calm: () => boolean, cue: (id: string) => void, onEnter: (exit: string) => (() => boolean), onClose: () => void }} o onEnter は「もう中が見えているか」を答える関数を返す */
export function createDungeonBook({ books, flags, calm, cue, onEnter, onClose }) {
  const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'dgbook', hidden: true })); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'ダンジョンの本');
  let openAt = 0, busy = false, stick = 0;
  const ready = () => !busy && performance.now() - openAt > 600; // 歩いてきた決定の連打で、読まないうちに入らない
  const btns = () => /** @type {HTMLButtonElement[]} */ ([...box.querySelectorAll('button')]);
  function hide() { box.hidden = true; box.className = ''; box.innerHTML = ''; busy = false; }
  /** @param {string} id @param {{ id: string, label: string }[]} ways */
  function open(id, ways) {
    const b = books[id]; if (!b) { onClose(); return; }
    box.innerHTML = `<div class="db-book"><section class="db-page left"><h2>${esc(b.title)}</h2>${memoMap(b, flags())}${(b.lines || []).map((/** @type {any} */ l) => `<p class="db-line">${esc(l.text)}</p>`).join('')}<button type="button" data-shut>本をとじる</button></section>`
      + `<section class="db-page right"><div class="db-pic" style="background-image:url('${esc(b.picture)}')"></div><div class="db-ways">${ways.map((w) => `<button type="button" class="go" data-way="${esc(w.id)}">${esc(w.label)}</button>`).join('')}</div></section></div>`;
    box.className = calm() ? '' : 'turning'; box.hidden = false; openAt = performance.now(); cue('sfx.book.open');
    /** @type {HTMLElement|null} */ (box.querySelector('.go'))?.focus();
  }
  function shut() { if (!ready()) return; cue('sfx.book.close'); hide(); onClose(); }
  /** @param {string} way */
  function go(way) {
    if (!ready()) return; busy = true; cue('sfx.page.turn01');
    const book = /** @type {HTMLElement} */ (box.querySelector('.db-book')), a = /** @type {HTMLElement} */ (box.querySelector('.db-pic')).getBoundingClientRect(), B = book.getBoundingClientRect(), k = Math.max(innerWidth / a.width, innerHeight / a.height) * 1.02;
    box.className = 'zoom'; if (!calm()) { const cx = a.x + a.width / 2, cy = a.y + a.height / 2; book.style.transformOrigin = `${cx - B.x}px ${cy - B.y}px`; book.style.transform = `translate(${innerWidth / 2 - cx}px, ${innerHeight / 2 - cy}px) scale(${k})`; }
    setTimeout(() => { const inside = onEnter(way), t0 = performance.now(); const wait = () => { if (!inside() && performance.now() - t0 < 8000) { requestAnimationFrame(wait); return; } box.classList.add('gone'); setTimeout(hide, 400); }; setTimeout(wait, 100); }, calm() ? 0 : 500);
  }
  box.addEventListener('click', (e) => { const b = /** @type {HTMLElement} */ (e.target).closest('button'); if (!b) return; if (b.dataset.way) go(b.dataset.way); else shut(); });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => { if (box.hidden) return; e.stopImmediatePropagation(); const bs = btns(), at = bs.indexOf(/** @type {any} */ (document.activeElement));
    if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (['Enter', ' ', 'z', 'Z'].includes(e.key)) { e.preventDefault(); if (!e.repeat) (bs[at] || bs.at(-1))?.click(); }
    else if (/^Arrow/.test(e.key)) { e.preventDefault(); if (e.repeat || performance.now() - stick < 90) return; stick = performance.now(); const n = bs.length, d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1; bs[at < 0 ? n - 1 : (at + d + n) % n]?.focus(); } }, true);
  return { open, isOpen: () => !box.hidden };
}
