// @ts-check
// 推理の手帳（2026-11-29 POLICY-MYSTERY-SAME-SCREEN「同じ画面でそれができるように」）：
// ゲームの画面の上に重ねて開く（別のページへ移らない）。見つけた手掛かり（前提・灯り・帳面・話）を読み返し、問いに順に答える。
// まちがえたら、その答えに合った言葉が出て調査にもどる（何も消えない・減点なし）。最後の問いに正しく答えると結末の言葉。
// 結末を読み終えると、手帳が結びの選択（返却帳の備考など）を開く。ヒントは何度でも見られる（費用なし）。
// 開いているあいだはキーと指をゲームに渡さない。調べている途中の事件があるときだけ、左上に「手帳」が出る（N キーでも開く）
import { caseState, activeCases, pendingLast, answer } from '../core/mystery.js';
import { applyEffects } from '../core/record.js';
import { arrowNav } from './keynav.js';
import { markKeys } from './keywords.js';

const KIND = /** @type {Record<string, string>} */ ({ premise: '前提', look: '調べたもの', ledger: '帳面', talk: '話' }); /* 見出しは事件ごとに kindNames で変えられる（灯りの短編は「灯りを見て」。2026-12-01 第1章の手帳で「灯りを見て」が出ていた） */

/**
 * @param {{ cases: import('../core/mystery.js').MysteryCase[], record: any, field: any, onChange: () => void }} o
 */
export function createNotebook({ cases, record, field, onChange }) {
  const btn = document.createElement('button'); btn.id = 'nb-btn'; btn.type = 'button'; btn.textContent = '手帳'; btn.hidden = true; btn.setAttribute('aria-keyshortcuts', 'N');
  const box = document.createElement('div'); box.id = 'notebook'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '推理の手帳');
  document.body.append(btn, box);
  /** @type {import('../core/mystery.js').MysteryCase|null} */ let cur = null;
  let mode = 'read', hint = -1; // read：読む／ask：問いに答える／last：結びの選択
  const esc = (/** @type {string} */ t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
  const say = (/** @type {string} */ key, /** @type {string} */ ev) => { field.state.message = { event: ev, dialogue: key, notes: [] }; };
  const set = (/** @type {Record<string, boolean>} */ flags) => { applyEffects(record, { flags }); onChange(); };
  function draw() {
    if (!cur) return;
    const s = caseState(cur, record.flags), rest = s.total - s.found.length; /* answerWhenReady：手掛かりが全部そろうまで「答える」を押せない（物語の推理。まだ聞いていない話が、まちがいの言葉で先に出ないように。2026-12-01 シナリオ室の確認 CH1-REASON-01） */
    const head = `<div class="nb-head"><h2>${esc(cur.title)}</h2>${mode === 'last' ? '' : '<button type="button" class="nb-x" data-nb="close">閉じる</button>'}</div>`; // 結びの選択は、選ぶまで閉じない（閉じるを出さない）
    if (mode === 'last' && cur.last) {
      const pic = Object.values(cur.images || {})[0]; // 結びにも、調べた物の絵を小さく（何について書くのかを絵で。2026-12-03）
      box.innerHTML = `<div class="nb-page">${head}${pic ? `<img class="nb-last-img" src="${esc(pic)}" alt="">` : ""}<h3>${esc(cur.last.prompt)}</h3><div class="nb-people">${cur.last.options.map((t, i) => `<button type="button" data-last="${i}">${esc(t)}</button>`).join('')}</div></div>`;
      return;
    }
    if (mode === 'ask') {
      const q = cur.questions[s.step];
      box.innerHTML = `<div class="nb-page">${head}<p class="nb-q">${esc(cur.question)}</p>` +
        `<h3>${s.step + 1}／${cur.questions.length}　${esc(q.prompt)}</h3><div class="nb-people">${q.options.map((x) => `<button type="button" data-opt="${esc(x.id)}">${esc(x.label)}</button>`).join('')}</div>` +
        `<div class="nb-foot"><button type="button" data-nb="read">まだ調べる</button></div><p class="nb-keys">キー：矢印で選んで Enter・1〜${q.options.length} 選ぶ・Backspace まだ調べる・Esc 閉じる</p></div>`;
      return;
    }
    const groups = Object.keys(KIND).map((k) => [k, s.found.filter((x) => (x.kind || 'look') === k)]).filter(([, a]) => a.length);
    const img = (/** @type {any} */ k) => (cur?.images?.[k] ? `<img class="nb-img" src="${esc(cur.images[k])}" alt="">` : ''); // 拡大の絵（手提げ灯など。形で手掛かりが分かる）
    // 読む量を減らす（2026-11-30 サニー「返し忘れた灯りはテキストが多くて面倒くさい」）：前提は名前を付けずに短い箇条書き、帳面は表、ほかは今まで通り。文は変えない
    const mk = (/** @type {string} */ t) => markKeys(esc(t), cur?.keywords);
    const part = (/** @type {string} */ k, /** @type {any[]} */ a) => {
      if (k === 'premise') return `<ul class="nb-pre">${a.map((x) => `<li>${mk(x.text)}</li>`).join('')}</ul>`;
      if (k === 'ledger') return a.map((x) => { const rows = String(x.text).split('\n').map((r) => r.split('　')); return `<table class="nb-ledger"><caption>${esc(x.name)}</caption><thead><tr><th>番号</th><th>借りた人</th><th>修理の記録</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r[0] || '')}</td><td>${esc(r[1] || '')}</td><td>${mk(r.slice(2).join('　').replace(/^修理：/, ''))}</td></tr>`).join('')}</tbody></table>`; }).join('');
      return `<ul class="nb-clues">${a.map((x) => `<li><b>${esc(x.name)}</b><span>${mk(x.text).replace(/\n/g, '<br>')}</span></li>`).join('')}</ul>`;
    };
    const body = groups.map(([k, a]) => `<h3>${esc(cur?.kindNames?.[/** @type {string} */ (k)] || KIND[/** @type {string} */ (k)])}</h3>${img(k)}${part(/** @type {string} */ (k), /** @type {any[]} */ (a))}`).join('');
    const answered = cur.questions.slice(0, Math.max(0, s.step)).map((q) => `<li class="done">${esc(q.prompt)}　答えた</li>`).join('');
    box.innerHTML = `<div class="nb-page">${head}<p class="nb-q">${esc(cur.question)}</p>${body || '<p class="nb-rest">まだ何も見つけていない</p>'}` +
      (rest ? `<p class="nb-rest"><i class="nb-pips" aria-hidden="true">${Array.from({ length: s.total }, (_, i) => `<i${i < s.found.length ? ' class="on"' : ''}></i>`).join('')}</i>まだ見つけていない手掛かりが、あと${rest}つ${cur.answerWhenReady ? '（そろったら答えられる）' : ''}</p>` : '') + (answered ? `<ul class="nb-clues">${answered}</ul>` : '') +
      (hint >= 0 && cur.hints?.length ? `<p class="nb-hint">ヒント：${esc(cur.hints[hint % cur.hints.length])}</p>` : '') +
      `<div class="nb-foot"><button type="button" data-nb="close">調べにもどる</button>${cur.hints?.length ? '<button type="button" data-nb="hint">ヒント</button>' : ''}<button type="button" class="go" data-nb="ask"${(cur.answerWhenReady ? !rest : s.found.length) ? '' : ' disabled'}>答える</button></div><p class="nb-keys">キー：矢印で選んで Enter${(cur.answerWhenReady ? !rest : s.found.length) ? '・A 答える' : ''}${cur.hints?.length ? '・H ヒント' : ''}・N か Esc 閉じる</p></div>`; /* キーの案内は、いま押せるボタンだけ（答えるが押せない間に「A 答える」が出ていた。2026-12-05 自動改善） */
  }
  function open() {
    if (field.state.message) return;
    const last = pendingLast(cases, record.flags), list = activeCases(cases, record.flags);
    if (last.length) { cur = last[0]; mode = 'last'; } else if (list.length) { cur = list[0]; mode = 'read'; } else return;
    hint = -1; box.hidden = false; draw();
  }
  function close() { box.hidden = true; mode = 'read'; }
  function pick(/** @type {string} */ id) {
    if (!cur) return;
    const c = cur, r = answer(c, record.flags, id);
    if (!r.ok) { close(); if (r.wrong) say(r.wrong, 'mystery:' + c.id); return; } // まちがい：言葉を出して調査へ（旗は変えない）
    if (r.set) set(r.set);
    if (r.done) { close(); say(c.ending, 'mystery:' + c.id); } else draw(); // 次の問いへ
  }
  btn.addEventListener('click', () => { btn.blur(); open(); });
  box.addEventListener('click', (e) => {
    if (e.target === box && mode !== 'last') { close(); return; } // 手帳のまわり（暗い所）を押すと閉じる（スマホ）。結びの選択は選ぶまで閉じない
    const t = /** @type {HTMLElement} */ (e.target).closest('button'); if (!t || !cur) return;
    const nb = t.getAttribute('data-nb');
    if (nb === 'close') { if (mode !== 'last') close(); }
    else if (nb === 'ask') { mode = 'ask'; draw(); } else if (nb === 'read') { mode = 'read'; draw(); }
    else if (nb === 'hint') { hint++; draw(); }
    else if (t.hasAttribute('data-opt')) pick(/** @type {string} */ (t.getAttribute('data-opt')));
    else if (t.hasAttribute('data-last') && cur.last) { const c = cur; set({ ['mys.' + c.id + '.closed']: true }); close(); say(c.last.closing, 'mystery:' + c.id); } // 結び：どれを選んでもよい
  });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation()); // 手帳をさわっても、下のゲームは歩かない
  window.addEventListener('keydown', (e) => {
    if (!box.hidden) {
      e.stopPropagation(); if (arrowNav(box, e)) return; if (e.repeat) return; // 矢印で選んで Enter（パッドの十字と A も。2026-11-30）
      const click = (/** @type {string} */ sel) => { const b = /** @type {HTMLButtonElement|null} */ (box.querySelector(sel)); if (b && !b.disabled) { e.preventDefault(); b.click(); } };
      if ((e.key === 'Escape' || e.key === 'n' || e.key === 'N') && mode !== 'last') { e.preventDefault(); close(); }
      else if (/^[1-9]$/.test(e.key)) click(mode === 'last' ? `[data-last="${Number(e.key) - 1}"]` : `.nb-people button:nth-child(${e.key})`); // 問い・結びの選択肢を番号で（2026-11-30 キーボードでも）
      else if ((e.key === 'a' || e.key === 'A') && mode === 'read') click('[data-nb="ask"]');
      else if ((e.key === 'h' || e.key === 'H') && mode === 'read') click('[data-nb="hint"]');
      else if (e.key === 'Backspace' && mode === 'ask') click('[data-nb="read"]');
      return;
    } // 開いているあいだ、キーはゲームに渡さない
    if ((e.key === 'n' || e.key === 'N') && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !btn.hidden) { e.preventDefault(); e.stopPropagation(); open(); }
  }, true);
  /** 毎コマ：調べている途中の事件があるときだけ「手帳」を出す。結末を読み終えたら、結びの選択を開く */
  function sync() {
    const free = box.hidden && !field.state.message && !document.body.classList.contains('intro'); // 表紙・始まりの演出のあいだは開かない（2026-11-30：結末の途中で閉じて読み直すと、表紙の上に結びの選択が出ていた）
    const show = free && activeCases(cases, record.flags).length > 0; if (btn.hidden === show) btn.hidden = !show;
    if (free && pendingLast(cases, record.flags).length) open();
  }
  return { sync, open, close, isOpen: () => !box.hidden };
}
