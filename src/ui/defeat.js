// @ts-check
import { arrowKey } from './keynav.js';
// 負けたあとの札（2026-12-01 サニー「そろそろ試しに決めて作ろうか」・GPT の案「負けても、試したこと以外は失わない」の試し）：
// 戦いに負けて「フィールドへ戻る」を押したら、その場で選ぶ。もう一度（同じ戦いをすぐ）／準備する（メニューを開く。閉じたあと、もう一度その敵か出来事にさわれば戦える）／いったん離れる。
// 戦いの側（battle/js/ui.js の SR.LOSE_RULE）で、経験値なし・HP/MP と使った物は戦う前のまま・見つけた弱点は覚えている、にしてある。長い会話は見直さない。
// 記録の読み込み（別の記録へ戻る）は、記録が自動の1つだけなので、まだ出さない（保存の仕組みの相談のあと）。

/** @param {{ onRetry: () => void, onPrepare: () => void, onLeave: () => void }} o */
export function createDefeat({ onRetry, onPrepare, onLeave }) {
  const box = document.createElement('div'); box.id = 'defeat'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '負けたとき');
  document.body.append(box);
  let shownAt = 0, sel = 0;
  const BTN = [['retry', 'もう一度'], ['prepare', '準備する'], ['leave', 'いったん離れる']];
  function draw() {
    box.innerHTML = `<div class="df-card"><h2>倒れてしまった</h2><p class="df-line">戦う前にもどった。HP・MP も持ち物も元のまま。<br>見つけた弱点は覚えている。</p>` +
      `<div class="df-foot">${BTN.map(([k, t], i) => `<button type="button" data-df="${k}"${i === sel ? ' class="sel"' : ''}>${t}</button>`).join('')}</div></div>`;
  }
  function choose(/** @type {string} */ k) {
    if (box.hidden || performance.now() - shownAt < 500) return;
    box.hidden = true;
    if (k === 'retry') onRetry(); else if (k === 'prepare') onPrepare(); else onLeave();
  }
  box.addEventListener('click', (e) => { const b = /** @type {Element} */ (e.target).closest('[data-df]'); if (b) choose(String(b.getAttribute('data-df'))); });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (box.hidden) return; e.stopPropagation(); e.preventDefault(); if (e.repeat) return; const ak = arrowKey(e);
    if (ak === 'ArrowLeft' || ak === 'ArrowUp') { sel = (sel + BTN.length - 1) % BTN.length; draw(); }
    else if (ak === 'ArrowRight' || ak === 'ArrowDown') { sel = (sel + 1) % BTN.length; draw(); }
    else if (e.key === 'Enter' || e.key === ' ') choose(BTN[sel][0]);
    else if (e.key === 'Escape') choose('leave');
  }, true);
  function open() { sel = 0; draw(); box.hidden = false; shownAt = performance.now(); }
  return { open, isOpen: () => !box.hidden };
}
