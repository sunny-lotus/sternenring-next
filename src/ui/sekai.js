// @ts-check
// 世界の地図（2026-12-31 サニー「ワールドマップを採用していきたい」）。節をまたぐ出口を通ると、倒れた頁がめくれて地図になり、コマが行き先へ歩く。
// えらぶ（コマが歩く）→「○○へ入る」を押す、の2段階。押すまでは、どこへも入らない（サニー「もう一段階ほしい」）。
// 絵は src/render/sekai-board.js（はじめて使う時に読む）、節のきまりは src/core/sekai.js。
import { crossing, landing, sectionOf, visitedSections } from '../core/sekai.js';

/** @param {{ data: any, maps: Record<string, any>, flags: () => Record<string, any>, calm: () => boolean, turn: () => void }} o */
export function createSekai({ data, maps, flags, calm, turn }) {
  const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'sekai', hidden: true })); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '世界の地図');
  const go = box.appendChild(Object.assign(document.createElement('button'), { type: 'button', hidden: true })), small = matchMedia('(pointer: coarse)').matches;
  /** @type {any} */ let board = null; /** @type {Promise<any>|null} */ let making = null; let failed = false, song = false, busy = false, cover = false;
  /** @type {any} */ let trip = null;
  const byCell = (/** @type {string} */ k) => data.sections.find((/** @type {any} */ s) => s.cell === k);
  const been = () => visitedSections(data, flags()).map((s) => s.cell);

  /** 絵を用意する。読めなければ、地図なしで先へ進む @param {string} home */
  function make(home) {
    if (board || failed) return Promise.resolve(board);
    return making ||= import('../render/sekai-board.js').then((m) => m.createSekaiBoard(data, { home, sections: data.sections.map((/** @type {any} */ s) => s.cell), been: been(), calm: calm() }))
      .then((b) => { board = b; box.prepend(b.canvas); return b; }).catch((e) => { failed = true; console.warn('世界の地図を用意できませんでした', e); return null; }).finally(() => { making = null; });
  }
  let nearAt = '', nearMs = 0;
  /** いまのページに、節をまたぐ出口があれば、歩いているあいだに絵を用意しておく @param {string} mapId */
  function near(mapId) {
    if (busy || board || making || failed) return; if (nearAt !== mapId) { nearAt = mapId; nearMs = performance.now(); return; }
    if (performance.now() - nearMs < 1500) return; const s = sectionOf(data, mapId); if (s && (maps[mapId].exits || []).some((/** @type {any} */ e) => crossing(data, mapId, e))) make(s.cell);
  }
  function label(/** @type {string} */ k) { const s = byCell(k); go.hidden = !s; if (s) { go.textContent = s.id === trip.from.id ? `${s.name}へもどる` : `${s.name}へ入る`; go.focus({ preventScroll: true }); } }
  const walk = (/** @type {string|null} */ k) => { if (!k || !board || board.mode() !== 'board') return; if (k !== board.here()) go.hidden = true; board.goTo(k); };

  /**
   * 地図をひらく。
   * @param {{ mapId: string, exit: any, photo: () => HTMLCanvasElement|null, onGo: (exit: any) => (() => boolean) }} t onGo は、えらんだ行き先の出口を受けとり「もう新しい頁が見えているか」を答える関数を返す
   */
  async function open({ mapId, exit, photo, onGo }) {
    const c = crossing(data, mapId, exit); if (!c || busy) return; busy = true; const [from, to] = c; trip = { from, to };
    const b = await Promise.race([make(from.cell), new Promise((r) => setTimeout(() => r(null), 12000))]);
    if (!b) { busy = false; onGo(exit); return; }
    go.onclick = () => {
      const s = byCell(b.here()); if (!s || b.mode() !== 'board') return; go.hidden = true; song = false; turn(); if (s.id !== from.id) b.mark(s.cell);
      b.leave(() => { cover = false; const inside = onGo(landing(exit, mapId, from, to, s)), t0 = performance.now(), wait = () => { if (!inside() && performance.now() - t0 < 15000) { requestAnimationFrame(wait); return; } busy = false; box.classList.add('gone'); setTimeout(shut, 520); }; wait(); });
    };
    b.onArrive((/** @type {string} */ k) => { if (k === to.cell || been().includes(k)) b.mark(k); label(k); });
    const was = been(); box.className = ''; box.hidden = false; song = true; cover = true; turn();
    b.open(from.cell, photo(), [...new Set([from.cell, to.cell, ...was])], was, () => { setTimeout(() => walk(to.cell), calm() ? 0 : 350); });
  }
  function shut() { box.hidden = true; box.className = ''; go.hidden = true; board?.rest(); if (small) { board?.canvas.remove(); board?.dispose(); board = null; } }

  box.addEventListener('click', (e) => { if (e.target !== board?.canvas || board.mode() !== 'board') return; walk(board.pick(e.clientX, e.clientY)); });
  box.addEventListener('pointermove', (e) => { if (!board || e.pointerType === 'touch') return; const k = board.mode() === 'board' && e.target === board.canvas ? board.pick(e.clientX, e.clientY) : null; board.hot(k); board.canvas.style.cursor = k ? 'pointer' : ''; });
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(ev, (e) => e.stopPropagation());
  addEventListener('resize', () => { if (board && !box.hidden) board.size(); });
  addEventListener('keydown', (e) => {
    if (box.hidden || !busy) return; e.stopImmediatePropagation(); if (e.key === 'Tab') return; const D = /** @type {Record<string, number[]>} */ ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] })[e.key];
    e.preventDefault(); if (e.repeat || board?.mode() !== 'board') return;
    if (D) walk(board.toward(D[0], D[1])); else if (['Enter', ' ', 'z', 'Z'].includes(e.key)) { if (!go.hidden) go.click(); } else if (e.key === 'Escape') walk(trip.from.cell); /* もとの所へ歩いてもどる。入るのは、ボタンを押してから */
  }, true);
  return { near, open, busy: () => busy, covers: () => cover, singing: () => song, crossing: (/** @type {string} */ mapId, /** @type {any} */ exit) => !failed && crossing(data, mapId, exit), debug: () => ({ busy, failed, ready: !!board, mode: board?.mode(), here: board?.here(), label: go.hidden ? '' : go.textContent, cost: () => board?.cost() }) };
}
