// @ts-check
import { symbolSvg } from './symbol.js';
import { keyHint } from './keynav.js';
// 章の終わりの札（2026-12-01 自動の回。第1章 v02 の「――第1章・終――」を、会話の窓の一行ではなく、プロローグの題と同じ暗い幕の上の札で見せる。サニーの「舞台のような雰囲気」）。
// 会話の行に { mini: 'chapter-end', chapter: '第1章', title: 'ノルンの星環祭' } があると開く。押す（キーは Enter・Space）と閉じて、会話を終える（src/main.js）。
// 出てから少しのあいだは押しても閉じない（読む前に飛ばさないように）。動きを減らす設定では、ゆっくり出る動きをなくす（CSS）。

/** 本をとじて幕が下り、押すと幕が上がって本がひらく（2026-12-31 改善案A25）。cue：音（'close'・'open'）、calm：動きを少なくする設定か（その時は、本の動きを出さない）
 * @param {{ onDone: () => void, cue?: (k: 'close'|'open') => void, calm?: () => boolean }} o */
export function createChapterEnd({ onDone, cue = () => {}, calm = () => false }) {
  const box = document.createElement('div'); box.id = 'chapend'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '章の終わり');
  document.body.append(box);
  const SHUT_MS = 1100, OPEN_MS = 1200; let shownAt = 0, book = false, closing = false;
  const cover = (/** @type {boolean} */ shut) => { box.querySelector('.bcover')?.remove(); const c = document.createElement('div'); c.className = shut ? 'bcover shut' : 'bcover'; c.innerHTML = '<i class="face"></i><i class="inside"></i>'; box.prepend(c); };
  /* 幕の奥の小さな星（2026-12-09 自動改善：止まった幕に、静かなまたたきを）。字のある真ん中はあける。置き方は毎回同じ */
  const sky = Array.from({ length: 34 }, (_, i) => { const u = (i * 0.618034) % 1, v = (i * 0.381966 + i * i * 0.0137) % 1, x = u < 0.5 ? u * 0.72 : 1 - (1 - u) * 0.72, r = i % 9 === 0 ? 3 : i % 3 === 0 ? 2 : 1.4; return `<i style="left:${(x * 100).toFixed(1)}%;top:${(4 + v * 88).toFixed(1)}%;width:${r}px;height:${r}px;animation-duration:${(3.4 + (i % 5) * 0.9).toFixed(1)}s;animation-delay:-${(i * 1.3 % 7).toFixed(1)}s"></i>`; }).join('');
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  /** @param {{ chapter?: string, title?: string }} c */
  function open(c = {}) {
    box.innerHTML = `<div class="ce-veil" aria-hidden="true"><div class="ce-sky">${sky}</div></div><div class="ce-in"><p class="ce-sym">${symbolSvg({ ring: true, size: 96 })}</p><p class="ce-ch">${esc(c.chapter || '')}</p>${c.title ? `<p class="ce-title">${esc(c.title)}</p>` : ''}<p class="ce-end">終</p><p class="ce-hint">${keyHint(window.matchMedia?.('(pointer: coarse)').matches ? 'タップで閉じる' : 'クリック・Enter で閉じる', '[A] で閉じる')}</p></div>`;
    book = !calm(); closing = false; box.classList.toggle('book', book); box.hidden = false; shownAt = performance.now() + (book ? SHUT_MS : 0);
    if (book) { cover(true); cue('close'); }
    setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('on'))), book ? SHUT_MS : 0);
  }
  function close() {
    if (box.hidden || closing || performance.now() - shownAt < 1800) return; closing = true;
    box.classList.remove('on'); setTimeout(() => { if (!book) { box.hidden = true; onDone(); return; } cover(false); cue('open'); setTimeout(() => { box.hidden = true; onDone(); }, OPEN_MS); }, 900);
  }
  box.addEventListener('click', close);
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => { if (box.hidden) return; e.stopPropagation(); if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); close(); } }, true);
  return { open, isOpen: () => !box.hidden };
}
