// 戦いを画面なしで何度も戦わせて、勝ちやすさを数える（2026-12-01 サニー「はじめてだから勝てるようにしたい」：第1章の男）。
// battle/js の data.js・icons.js・engine.js・loadout.js をそのまま読み、フィールドから開いた戦いと同じく ナハト・ヴォルト（members=NV）・Lv1・kit custom・tune tense で、
// 味方は戦いの「自動」（smartPick）、敵は autoAct で動かす。
// 使い方：node tools/sim-battle.mjs [敵の組=ch1man] [回数=200] [Lv=1] [試しの config の JSON]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const enc = process.argv[2] || 'ch1man', N = Number(process.argv[3] || 200), LV = Number(process.argv[4] || 1);
const mem = {};
const store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Boolean, Set, Map, Error, isFinite, parseFloat, parseInt, URLSearchParams, URL, RegExp, Promise, Symbol, WeakMap, setTimeout: () => 0, clearTimeout: () => 0 };
ctx.window = ctx; ctx.self = ctx; ctx.localStorage = store; ctx.location = { search: '?field=1&members=NV' }; ctx.parent = ctx;
ctx.document = { createElement: () => ({ style: {}, getContext: () => null, setAttribute() {}, appendChild() {} }), getElementById: () => null, querySelector: () => null, addEventListener() {}, body: { classList: { add() {}, remove() {}, contains: () => false } } };
ctx.navigator = { userAgent: 'node' };
vm.createContext(ctx);
for (const f of ['data.js', 'icons.js', 'engine.js', 'loadout.js']) vm.runInContext(readFileSync(new URL('../battle/js/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
const SR = ctx.SR;
SR.fieldCtx = Object.assign({}, SR.fieldCtx || {}, { members: ['N', 'V'] });
if (process.argv[5]) Object.assign(SR.encounters[enc].config, JSON.parse(process.argv[5])); /* 試しの数値：'{"hp":600,"maxHp":600}' など（ゲームのデータは変えない） */
if (LV > 1 && SR.level) { let e = 0; for (let l = 1; l < LV; l++) e += 40 + l * 20; for (const id of ['N', 'V']) SR.level.add(id, e); } /* data.js の need(lv)=40+lv*20 を足して、ちょうどその Lv に */

let win = 0, lose = 0, other = 0, turnsW = 0; const left = [], foeLeft = [], actsL = [];
for (let s = 1; s <= N; s++) {
  const B = new SR.Battle({ kit: 'custom', encounter: enc, tune: 'tense', seed: s * 7919 });
  let guard = 0;
  while (!B.outcome && guard++ < 4000) {
    B.next();
    if (B.outcome) break;
    if (B.skip) continue;
    if (B.curKind !== 'hero') { B.autoAct(); continue; }
    const u = B.cur; if (!u) continue;
    const r = B.autoPick(u);
    B.act({ skill: r.skill, target: r.target ? r.target.id : null, boost: r.boost || 0 });
  }
  if (B.outcome === 'win') { win++; turnsW += B.heroes.reduce((a, h) => a + (h.turns || 0), 0); left.push(B.heroes.reduce((a, h) => a + Math.max(0, h.hp), 0) / B.heroes.reduce((a, h) => a + h.maxHp, 0)); }
  else if (B.outcome) { lose++; foeLeft.push(B.enemies.reduce((a, e) => a + Math.max(0, e.hp), 0) / B.enemies.reduce((a, e) => a + e.maxHp, 0)); actsL.push(B.heroes.reduce((a, h) => a + (h.turns || 0), 0)); } else other++;
}
const heroes = new SR.Battle({ kit: 'custom', encounter: enc, tune: 'tense', seed: 1 });
console.log(`${enc}（${SR.encounters[enc].name}）味方 ${heroes.heroes.map((h) => h.id + ' Lv' + (h.lv || 1) + ' HP' + h.maxHp).join('・')}／敵 ${heroes.enemies.map((e) => (e.name || e.id) + ' Lv' + e.lv + ' HP' + e.maxHp + ' ブレイク' + e.maxK).join('・')}`);
console.log(`${N}回：勝ち ${win}・負け ${lose}・決着なし ${other}（勝率 ${Math.round((win / N) * 100)}%）` + (win ? `、勝ったときの残りHP 平均${Math.round((left.reduce((a, b) => a + b, 0) / win) * 100)}%・味方の行動 平均${Math.round(turnsW / win)}回` : '') + (lose ? `、負けたときの敵の残りHP 平均${Math.round((foeLeft.reduce((a, b) => a + b, 0) / lose) * 100)}%・味方の行動 平均${Math.round(actsL.reduce((a, b) => a + b, 0) / lose)}回` : ''));
