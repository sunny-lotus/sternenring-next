// 推理短編（2026-11-29 POLICY-MYSTERY-SAME-SCREEN・orders/MYSTERY-LANTERN「返し忘れた灯り」）：試しの店で、灯り→帳面→三人の話→問い2つ→結末→結び
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadAll, run } from './helpers.mjs';
import { InputState } from '../src/core/input.js';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';
import { caseState, activeCases, pendingLast, answer } from '../src/core/mystery.js';

const d = loadAll();
const M = JSON.parse(readFileSync(new URL('../data/mysteries.json', import.meta.url), 'utf8'));
const dialogue = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));

test('事件の定義：手掛かりを見つける所・問い・言葉がそろっている', () => {
  for (const c of M.cases) {
    const m = d.maps[c.map]; assert.ok(m, c.id + ' の部屋');
    for (const k of [c.ending, c.last?.closing, ...c.questions.flatMap((q) => q.options.map((o) => o.wrong))].filter(Boolean)) assert.ok(dialogue.lines[k], k);
    for (const q of c.questions) assert.equal(q.options.filter((o) => o.ok).length, 1, c.id + ' の問い ' + q.id + ' の正解は一つ');
    const setFlags = [...(m.events || []), ...(m.npcs || [])].flatMap((e) => (e.pages || []).flatMap((p) => Object.keys(p.set?.flags || {})));
    assert.ok(setFlags.includes('mys.' + c.id + '.open'), c.id + '：始まる所');
    for (const x of c.clues) assert.ok(setFlags.includes('mys.' + c.id + '.clue.' + x.id), c.id + '：手掛かり ' + x.id + ' を見つける所');
  }
});

test('返し忘れた灯り：自由な順に調べ、まちがえても調査へもどれ（旗は変わらない）、人物→決め手の順に答えて解け、結びまで行ける', () => {
  const c = M.cases.find((x) => x.id === 'lantern'), record = createRecord();
  const field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record, flagNote: (k, v) => (v && k.startsWith('mys.lantern.clue.') ? 'note:' + k : null) });
  const input = new InputState({ buffer: d.world.inputBuffer });
  const look = (x, y, dir) => { field.warp('test-mystery', x, y, dir); input.pressAction(); run(field, input, 20); const m = field.state.message; field.closeMessage(); return m || {}; };
  // 先に人と話してもよい（自由な順）
  assert.equal(look(2, 2, 'left').dialogue, 'mystery.lantern.talk-woman');
  assert.equal(activeCases(M.cases, record.flags).length, 0, 'まだ灯りを見ていない');
  assert.equal(look(3, 2, 'down').dialogue, 'mystery.lantern.opening'); // 返却台の灯り（3,3）
  assert.equal(activeCases(M.cases, record.flags).length, 1);
  assert.equal(look(3, 2, 'down').dialogue, 'mystery.lantern.look'); // 二度目は灯りの特徴
  assert.equal(look(4, 2, 'up').dialogue, 'mystery.lantern.ledger'); // 貸出帳（4,1）
  look(4, 2, 'right'); look(2, 4, 'left'); // 若者（5,2）・年配の男性（1,4）
  const s = caseState(c, record.flags); assert.equal(s.found.length, s.total, '手掛かりをぜんぶ見つけた');
  // 問い1：人物
  const before = JSON.stringify(record.flags);
  assert.equal(answer(c, record.flags, 'woman').wrong, 'mystery.lantern.wrong-person');
  assert.equal(answer(c, record.flags, 'young').wrong, 'mystery.lantern.wrong-person');
  assert.equal(JSON.stringify(record.flags), before, 'まちがえても旗は変わらない');
  let r = answer(c, record.flags, 'old'); assert.ok(r.ok && !r.done); Object.assign(record.flags, r.set);
  assert.equal(caseState(c, record.flags).step, 1, '次は決め手');
  // 問い2：決め手（それぞれの言葉）
  assert.equal(answer(c, record.flags, 'leather').wrong, 'mystery.lantern.wrong-leather');
  assert.equal(answer(c, record.flags, 'ring').wrong, 'mystery.lantern.wrong-ring');
  assert.equal(caseState(c, record.flags).step, 1, 'まちがえても、人物の答えは残る');
  r = answer(c, record.flags, 'both'); assert.ok(r.ok && r.done); Object.assign(record.flags, r.set);
  assert.equal(activeCases(M.cases, record.flags).length, 0);
  assert.equal(pendingLast(M.cases, record.flags).length, 1, '結末のあと、結びの選択');
  record.flags['mys.lantern.closed'] = true; assert.equal(pendingLast(M.cases, record.flags).length, 0);
});
