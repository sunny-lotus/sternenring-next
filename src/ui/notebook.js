// @ts-check
// 推理の手帳（2026-11-29 POLICY-MYSTERY-SAME-SCREEN「同じ画面でそれができるように」）：
// ゲームの画面の上に重ねて開く（別のページへ移らない）。見つけた手掛かりを読み、人物と根拠の手掛かりを選んで答える。
// まちがえたら「つじつまが合わない」と出て調査にもどる（何も消えない）。正しければ解けた言葉。閉じればそのまま歩ける。
// 開いているあいだはキーと指をゲームに渡さない。調べている途中の事件があるときだけ、左上に「手帳」が出る（N キーでも開く）
import { caseState, activeCases, judge } from '../core/mystery.js';
import { applyEffects } from '../core/record.js';

/**
 * @param {{ cases: import('../core/mystery.js').MysteryCase[], record: any, field: any, onChange: () => void }} o
 */
export function createNotebook({ cases, record, field, onChange }) {
  const btn = document.createElement('button'); btn.id = 'nb-btn'; btn.type = 'button'; btn.textContent = '手帳'; btn.hidden = true; btn.setAttribute('aria-keyshortcuts', 'N');
  const box = document.createElement('div'); box.id = 'notebook'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '推理の手帳');
  document.body.append(btn, box);
  /** @type {import('../core/mystery.js').MysteryCase|null} */ let cur = null; /** @type {string|null} */ let person = null; let picked = new Set(), answering = false;
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  function draw() {
    if (!cur) return;
    const s = caseState(cur, record.flags), rest = s.total - s.found.length;
    const clues = s.found.map((x) => `<li${answering ? ` class="pick${picked.has(x.id) ? ' on' : ''}" data-clue="${esc(x.id)}"` : ''}><b>${esc(x.name)}</b><span>${esc(x.text)}</span></li>`).join('') + (rest ? `<li class="rest">まだ見つけていない手掛かりが、あと${rest}つ</li>` : '');
    box.innerHTML = `<div class="nb-page"><div class="nb-head"><h2>${esc(cur.title)}</h2><button type="button" class="nb-x" data-nb="close">閉じる</button></div>` +
      `<p class="nb-q">${esc(cur.question)}</p>` +
      (answering
        ? `<h3>だれ？</h3><div class="nb-people">${cur.people.map((p) => `<button type="button" class="pick${person === p.id ? ' on' : ''}" data-person="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>` +
          `<h3>根拠の手掛かり（いくつでも）</h3><ul class="nb-clues">${clues}</ul>` +
          `<div class="nb-foot"><button type="button" data-nb="back">調べにもどる</button><button type="button" class="go" data-nb="judge"${person && picked.size ? '' : ' disabled'}>これで答える</button></div>`
        : `<h3>見つけた手掛かり</h3><ul class="nb-clues">${clues || '<li class="rest">まだ何も見つけていない</li>'}</ul>` +
          `<div class="nb-foot"><button type="button" data-nb="close">調べにもどる</button><button type="button" class="go" data-nb="answer"${s.found.length ? '' : ' disabled'}>答える</button></div>`) +
      '</div>';
  }
  function open() {
    const list = activeCases(cases, record.flags); if (!list.length || field.state.message) return;
    cur = list[0]; person = null; picked = new Set(); answering = false; box.hidden = false; draw();
  }
  function close() { box.hidden = true; answering = false; }
  function submit() {
    if (!cur || !person || !picked.size) return;
    const c = cur, ok = judge(c, record.flags, person, [...picked]);
    close();
    if (ok) { applyEffects(record, { flags: { ['mys.' + c.id + '.solved']: true } }); onChange(); }
    field.state.message = { event: 'mystery:' + c.id, dialogue: ok ? c.right : c.wrong, notes: [] }; // まちがえても何も消えない。閉じれば調査にもどる
  }
  btn.addEventListener('click', () => { btn.blur(); open(); });
  box.addEventListener('click', (e) => {
    if (e.target === box) { close(); return; } // 手帳のまわり（暗い所）を押すと閉じる（スマホ）
    const t = /** @type {HTMLElement} */ (e.target).closest('button, li[data-clue]'); if (!t) return;
    const nb = t.getAttribute('data-nb');
    if (nb === 'close') close(); else if (nb === 'answer') { answering = true; draw(); } else if (nb === 'back') { answering = false; draw(); } else if (nb === 'judge') submit();
    else if (t.hasAttribute('data-person')) { person = t.getAttribute('data-person'); draw(); }
    else if (t.hasAttribute('data-clue')) { const id = /** @type {string} */ (t.getAttribute('data-clue')); if (picked.has(id)) picked.delete(id); else picked.add(id); draw(); }
  });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation()); // 手帳をさわっても、下のゲームは歩かない
  window.addEventListener('keydown', (e) => {
    if (!box.hidden) { if (e.key === 'Escape' || e.key === 'n' || e.key === 'N') { e.preventDefault(); close(); } e.stopPropagation(); return; } // 開いているあいだ、キーはゲームに渡さない
    if ((e.key === 'n' || e.key === 'N') && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !btn.hidden) { e.preventDefault(); e.stopPropagation(); open(); }
  }, true);
  /** 毎コマ：調べている途中の事件があるときだけ「手帳」を出す */
  function sync() { const show = box.hidden && !field.state.message && activeCases(cases, record.flags).length > 0; if (btn.hidden === show) btn.hidden = !show; }
  return { sync, open, close, isOpen: () => !box.hidden };
}
