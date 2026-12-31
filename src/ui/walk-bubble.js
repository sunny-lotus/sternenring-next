// @ts-check
// 歩きながらの小さな吹き出し（2026-12-31 改善案B2・B4・B5・C7の一言）。歩みを止めない・押さなくても進む・会話や戦いが始まったら消える
import { pickTalk, readMs, hintLine } from '../core/walk-talk.js';

const HINT_AFTER = 60000; /* 同じ目当てのまま、これだけ歩いたり迷ったりしたら、ヴォルトに聞けるようになる */
const GAP = 45000; /* 掛け合いと掛け合いのあいだ */

/**
 * @param {{ data: any, field: any, record: any, names: (id: string) => string, html: (t: string) => string, place: (el: HTMLElement, who: string) => boolean, step: () => string|null, changed: () => void }} o
 */
export function createWalkBubble({ data, field, record, names, html, place, step, changed }) {
  const el = document.createElement('div'); el.id = 'walk-bubble'; el.hidden = true; el.setAttribute('role', 'status'); el.innerHTML = '<p class="who"></p><p class="tx"></p>'; document.body.append(el);
  /** @type {{ lines: { who: string, text: string }[], i: number, until: number, id?: string } | null} */ let now = null;
  let map = '', base = 0, lastEnd = -GAP, goal = /** @type {string|null} */ (null), stuck = 0, asked = 0, told = false, prev = 0, later = /** @type {{ l: any, at: number } | null} */ (null);
  const show = () => { const l = now?.lines[now.i]; if (!now || !l) { now = null; el.hidden = true; return; } now.until = performance.now() + readMs(l.text); /** @type {HTMLElement} */ (el.children[0]).textContent = names(l.who); el.children[1].innerHTML = html(l.text); el.hidden = false; };
  const party = () => field.state.actors.map((/** @type {any} */ a) => a.id);
  const start = (/** @type {{ who: string, text: string }[]} */ lines, /** @type {string} */ id = '') => { now = { lines, i: 0, until: 0, id }; show(); };
  return {
    /** ヴォルトに聞けるか（「調べる」のボタンが「聞く」になる） */
    get canAsk() { return stuck >= HINT_AFTER && !!hintLine(data, goal, 0, field.state.mapId, record.flags) && party().includes('volt'); },
    /** 前に何も無い所で決定を押した時 */
    ask() { if (!this.canAsk || now) return false; const t = hintLine(data, goal, asked, field.state.mapId, record.flags); if (!t) return false; asked++; start([{ who: 'volt', text: t }]); return true; },
    /** 1人の一言（ひと休みのしるし・切り株の灯りといっしょに） @param {string} key @param {number} [wait] 出すまでのミリ秒 */
    rest(key, wait = 0) { const l = data.rest?.[key]; if (l && party().includes(l.who)) { if (wait) later = { l, at: performance.now() + wait }; else start([l]); } },
    /** 毎コマ @param {boolean} busy 会話・戦い・本・演出の間 */
    tick(busy) {
      const t = performance.now(), dt = Math.min(200, t - prev); prev = t;
      if (busy) { if (now) { now = null; el.hidden = true; } return; }
      const g = step(); if (g !== goal) { goal = g; stuck = 0; asked = 0; told = false; } else stuck += dt;
      if (!told && this.canAsk) { told = true; field.sceneAct([{ emote: 'idea', who: 'volt', ms: 2600 }]); }
      if (field.state.mapId !== map) { map = field.state.mapId; base = field.state.steps; later = null; if (now) { now = null; el.hidden = true; } }
      if (later && t >= later.at) { start([later.l]); later = null; }
      if (now) {
        if (t >= now.until) { now.i++; if (now.i >= now.lines.length) { if (now.id) { record.flags['walk.' + now.id] = true; changed(); lastEnd = t; base = field.state.steps; } now = null; el.hidden = true; } else show(); }
      } else {
        const k = pickTalk(data, { mapId: map, flags: record.flags, steps: field.state.steps - base, party: party() });
        if (k && (t - lastEnd >= GAP || k.id === 'before-man')) start(k.lines, k.id);
      }
      if (now) el.style.opacity = place(el, now.lines[now.i].who) ? '1' : '0';
    },
    debug: () => ({ now, goal, stuck, asked, steps: field.state.steps - base }),
    /** 確かめ用：待たずに聞けるようにする */ hurry() { stuck = HINT_AFTER; lastEnd = -GAP; },
  };
}
