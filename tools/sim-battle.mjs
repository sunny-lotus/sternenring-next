// 戦いを画面なしで何度も戦わせて、勝ちやすさを数える（2026-12-01 サニー「はじめてだから勝てるようにしたい」：第1章の男）。
// battle/js の data.js・icons.js・engine.js・loadout.js をそのまま読み、フィールドから開いた戦いと同じく ナハト・ヴォルト（members=NV）・Lv1・kit custom・tune tense で、
// 味方は戦いの「自動」（smartPick）、敵は autoAct で動かす。
// 使い方：node tools/sim-battle.mjs [敵の組=ch1man] [回数=200] [Lv=1] [試しの config の JSON]
//        node tools/sim-battle.mjs chain:swarm,normal,swarm,normal [回数]（森の連戦。HP を引きつぐ）
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const RING = process.env.RING === '1'; /* 星の環の試し（RING=1。2026-12-05） */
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

/** 1回戦う（味方は自動）。carry・bag はフィールドの連戦と同じ渡し方 */
function fight(key, seed, carry, bag) {
  const B = new SR.Battle({ kit: 'custom', encounter: key, tune: 'tense', seed, bag, carry, mpRegenMul: carry ? SR.chainMpRegen : 1, ring: RING });
  let guard = 0;
  while (!B.outcome && guard++ < 4000) {
    B.next(); if (B.outcome) break; if (B.skip) continue;
    if (B.curKind !== 'hero') { B.autoAct(); continue; }
    const u = B.cur; if (!u) continue; const r = B.autoPick(u);
    B.act({ skill: r.skill, target: r.target ? r.target.id : null, boost: r.boost || 0 });
  }
  return B;
}
/* 連戦（chain:swarm,normal,...）：HP・MP をつぎの戦いへ引きつぎ、勝つとレベル経験値（lvExp.normal）。負けたら戦う前にもどる（rewind）ので、同じ状態でもう一度（3回まで）。
   はじめに持っていく物は薬草3（新しい記録と同じ）。使った物は勝ったときだけ減る */
if (enc.startsWith('chain:')) {
  const list = enc.slice(6).split(','), tries = 3;
  let done = 0, retries = 0, stuckAt = {}; const endHp = [], lvs = [];
  for (let s = 1; s <= N; s++) {
    for (const k of Object.keys(mem)) delete mem[k];
    SR.level.reset();
    let carry = null, bag = { '薬草': 3 }, ok = true;
    for (let i = 0; i < list.length && ok; i++) {
      let B = null;
      for (let t = 0; t < tries; t++) { B = fight(list[i], s * 7919 + i * 131 + t * 17, carry, Object.assign({}, bag)); if (B.outcome === 'win') break; retries++; }
      if (B.outcome !== 'win') { ok = false; stuckAt[i + 1 + '戦目 ' + list[i]] = (stuckAt[i + 1 + '戦目 ' + list[i]] || 0) + 1; break; }
      carry = {}; B.heroes.forEach((u) => { carry[u.id] = { hp: Math.max(0, u.hp) / u.maxHp, mp: u.mp, down: u.hp <= 0 }; });
      if (process.env.REST) carry = null; /* 比べ用：戦いのあいだに毎回休む（全回復）とどうなるか */
      bag = Object.assign({}, B.bag);
      for (const id of ['N', 'V']) SR.level.add(id, SR.lvExp.normal);
    }
    if (ok) { done++; endHp.push(carry ? Object.values(carry).reduce((a, c) => a + c.hp, 0) / 2 : 1); lvs.push(SR.level.lv('N')); }
  }
  console.log(`連戦 ${list.join('→')}（ナハト・ヴォルト Lv1 から、負けたら同じ状態で${tries}回まで${process.env.REST ? '・戦いのあいだに毎回休む' : ''}）`);
  console.log(`${N}回：最後まで勝ちぬけた ${done}（${Math.round((done / N) * 100)}%）、負けてやり直した回数 平均${(retries / N).toFixed(1)}` + (done ? `、終わったときのHP 平均${Math.round((endHp.reduce((a, b) => a + b, 0) / done) * 100)}%・Lv${Math.min(...lvs)}〜${Math.max(...lvs)}` : '') + (Object.keys(stuckAt).length ? `、止まった所 ${Object.entries(stuckAt).map(([k, v]) => k + '×' + v).join('・')}` : ''));
  process.exit(0);
}
let win = 0, lose = 0, other = 0, turnsW = 0; const left = [], foeLeft = [], actsL = [];
for (let s = 1; s <= N; s++) {
  const B = new SR.Battle({ kit: 'custom', encounter: enc, tune: 'tense', seed: s * 7919, ring: RING });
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
