// @ts-check
// 開いた紙（手帳・本棚）の中を、矢印で選んで Enter で押す（2026-11-30 自動改善）。
// ゲームパッドは十字＝矢印・A＝Enter として流れてくるので、数字キーの無いパッドでも選べる。
// 上・左＝一つ前、下・右＝一つ次（端は反対の端へ回る）。何も選んでいないときの矢印は、最初（上・左なら最後）を選ぶ。

/** @param {ParentNode} box */
export function navButtons(box) {
  return /** @type {HTMLButtonElement[]} */ ([...box.querySelectorAll('button')].filter((b) => !b.disabled && !b.hidden && b.offsetParent !== null));
}

/**
 * 矢印・Enter を受けたら true（呼んだ側はそこで終える）。
 * @param {HTMLElement} box @param {KeyboardEvent} e @param {(box: HTMLElement) => HTMLButtonElement[]} [list]
 */
export function arrowNav(box, e, list = navButtons) {
  const k = e.key;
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
  const n = i < 0 ? (step > 0 ? 0 : bs.length - 1) : (i + step + bs.length) % bs.length;
  bs[n].focus(); bs[n].scrollIntoView?.({ block: 'nearest' });
  return true;
}
