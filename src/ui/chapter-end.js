// @ts-check
import { symbolSvg } from './symbol.js';
// 章の終わりの札（2026-12-01 自動の回。第1章 v02 の「――第1章・終――」を、会話の窓の一行ではなく、プロローグの題と同じ暗い幕の上の札で見せる。サニーの「舞台のような雰囲気」）。
// 会話の行に { mini: 'chapter-end', chapter: '第1章', title: 'ノルンの星環祭' } があると開く。押す（キーは Enter・Space）と閉じて、会話を終える（src/main.js）。
// 出てから少しのあいだは押しても閉じない（読む前に飛ばさないように）。動きを減らす設定では、ゆっくり出る動きをなくす（CSS）。

/** @param {{ onDone: () => void }} o */
export function createChapterEnd({ onDone }) {
  const box = document.createElement('div'); box.id = 'chapend'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '章の終わり');
  document.body.append(box);
  let shownAt = 0;
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  /** @param {{ chapter?: string, title?: string }} c */
  function open(c = {}) {
    box.innerHTML = `<div class="ce-in"><p class="ce-sym">${symbolSvg({ ring: true, size: 96 })}</p><p class="ce-ch">${esc(c.chapter || '')}</p>${c.title ? `<p class="ce-title">${esc(c.title)}</p>` : ''}<p class="ce-end">終</p><p class="ce-hint">${window.matchMedia?.('(pointer: coarse)').matches ? 'タップで閉じる' : 'クリック・Enter で閉じる'}</p></div>`;
    box.hidden = false; shownAt = performance.now();
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('on')));
  }
  function close() {
    if (box.hidden || performance.now() - shownAt < 1800) return;
    box.classList.remove('on'); setTimeout(() => { box.hidden = true; onDone(); }, 900);
  }
  box.addEventListener('click', close);
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => { if (box.hidden) return; e.stopPropagation(); if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); close(); } }, true);
  return { open, isOpen: () => !box.hidden };
}
