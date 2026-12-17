// @ts-check
// 開いた紙（手帳・本棚）の中を、矢印で選んで Enter で押す（2026-11-30 自動改善）。
// ゲームパッドは十字＝矢印・A＝Enter として流れてくるので、数字キーの無いパッドでも選べる。
// 上・左＝一つ前、下・右＝一つ次（端は反対の端へ回る）。何も選んでいないときの矢印は、最初（上・左なら最後）を選ぶ。

const WASD = /** @type {Record<string, string>} */ ({ KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' });
/** 歩くときと同じ WASD を、矢印として読む（2026-12-09 自動改善：カーソルのある画面で、矢印しか効かなかった）。ほかのキーはそのまま @param {KeyboardEvent} e @returns {string} */
export const arrowKey = (e) => (!e.ctrlKey && !e.altKey && !e.metaKey && WASD[e.code]) || e.key;

/** キーの案内を2通り書いておく：キーボードの時と、コントローラーの時（body.pad-ui。出し分けは index.html の CSS）。ボタンの名前は [A] のように書くと丸い札になる（779-804）
 * @param {string} key @param {string} pad */
export const keyHint = (key, pad) => `<span class="by-key">${key}</span><span class="by-pad">${pad.replace(/\[([^\]]+)\]/g, '<b>$1</b>')}</span>`;

/** @param {ParentNode} box */
export function navButtons(box) {
  return /** @type {HTMLButtonElement[]} */ ([...box.querySelectorAll('button')].filter((b) => !b.disabled && !b.hidden && b.offsetParent !== null));
}

/**
 * 矢印・Enter を受けたら true（呼んだ側はそこで終える）。
 * @param {HTMLElement} box @param {KeyboardEvent} e @param {(box: HTMLElement) => HTMLButtonElement[]} [list]
 */
export function arrowNav(box, e, list = navButtons) {
  const k = arrowKey(e);
  if (k === 'Enter') { // スペースは押さない（ブラウザがそのまま押すので、二度押しになる）
    const f = document.activeElement;
    if (f instanceof HTMLButtonElement && box.contains(f) && !f.disabled) { e.preventDefault(); if (!e.repeat) f.click(); return true; }
    return false;
  }
  const step = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 0;
  if (!step) return false;
  e.preventDefault();
  const bs = list(box); if (!bs.length) return true;
  const i = bs.indexOf(/** @type {any} */ (document.activeElement));
  const g = i >= 0 ? spatial(bs, i, k) : -1; /* 2列などで並んでいる時は、見たままの向き（上下＝縦、左右＝同じ行）へ。向きに無ければ前後の順（2026-12-03 本棚の2列） */
  const st = bs.findIndex((b) => b.hasAttribute?.('data-navstart')); /* 何も選んでいない時の始まり（本棚なら「つぎに読む」の本。2026-12-04） */
  const n = g >= 0 ? g : i < 0 ? (st >= 0 ? st : step > 0 ? 0 : bs.length - 1) : (i + step + bs.length) % bs.length;
  if (box.classList && !box.classList.contains('keynav')) { box.classList.add('keynav'); box.addEventListener('pointerdown', () => box.classList.remove('keynav'), { once: true, capture: true }); } /* 選んでいる所の枠を出す印。パッドの合図では :focus-visible が付かず、枠が見えなかった。さわったら消す（2026-12-09） */
  bs[n].focus(); bs[n].scrollIntoView?.({ block: 'nearest' });
  return true;
}

/** ちらばって並ぶ物（串焼き屋の屋台の、客・焼き台・手元・タレと塩）の中で、押した向きにいちばん近い物。まっすぐ先を先に、ななめは遠いとみなす。無ければ -1（779-798）
 * @param {{x:number,y:number,w:number,h:number}[]} rs @param {number} i @param {string} k */
export function nearest(rs, i, k) {
  const a = rs[i]; if (!a) return -1;
  const V = k === 'ArrowUp' || k === 'ArrowDown', sg = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1;
  let best = -1, bd = Infinity;
  rs.forEach((r, j) => {
    if (j === i) return;
    const dx = r.x + r.w / 2 - a.x - a.w / 2, dy = r.y + r.h / 2 - a.y - a.h / 2, go = (V ? dy : dx) * sg;
    if (go < (V ? a.h : a.w) / 2) return; // まん中が、自分のはしより向こうにある物だけ（焼き台から左で、真下の手元へ行かない）
    const side = V ? Math.max(0, Math.abs(dx) - (a.w + r.w) / 2) : Math.max(0, Math.abs(dy) - (a.h + r.h) / 2); // はばが重なっていれば、横のずれは数えない
    const d = go + side * 3 + Math.abs(V ? dx : dy) * 0.2;
    if (d < bd) { bd = d; best = j; }
  });
  return best;
}

/** 見たままの向きにある、いちばん近いボタン（無ければ -1。位置が取れない時も -1） @param {HTMLElement[]} bs @param {number} i @param {string} k */
export function spatial(bs, i, k) {
  const R = (/** @type {any} */ b) => (typeof b.getBoundingClientRect === 'function' ? b.getBoundingClientRect() : null);
  const a = R(bs[i]); if (!a || !a.width) return -1;
  const cx = a.left + a.width / 2, cy = a.top + a.height / 2;
  let best = -1, bd = Infinity;
  bs.forEach((b, j) => {
    if (j === i) return; const r = R(b); if (!r || !r.width) return;
    const x = r.left + r.width / 2, y = r.top + r.height / 2, dx = x - cx, dy = y - cy;
    const sameRow = Math.abs(dy) < Math.min(a.height, r.height) / 2;
    const ok = k === 'ArrowDown' ? dy > a.height / 2 : k === 'ArrowUp' ? dy < -a.height / 2 : k === 'ArrowRight' ? sameRow && dx > 4 : k === 'ArrowLeft' ? sameRow && dx < -4 : false;
    if (!ok) return;
    const d = (k === 'ArrowDown' || k === 'ArrowUp') ? Math.abs(dy) * 1000 + Math.abs(dx) : Math.abs(dx);
    if (d < bd) { bd = d; best = j; }
  });
  return best;
}
