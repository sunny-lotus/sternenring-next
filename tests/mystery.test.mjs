// 推理短編の仕組み（2026-11-29 POLICY-MYSTERY-SAME-SCREEN）：試しの部屋で、相談→手掛かり→答え合わせ（まちがえても調査にもどれる）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadAll, run } from './helpers.mjs';
import { InputState } from '../src/core/input.js';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';
import { caseState, activeCases, judge } from '../src/core/mystery.js';

const d = loadAll();
const M = JSON.parse(readFileSync(new URL('../data/mysteries.json', import.meta.url), 'utf8'));
const dialogue = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));

test('事件の定義：手掛かり・人物・答え・言葉がそろっている', () => {
  for (const c of M.cases) {
    assert.ok(d.maps[c.map], c.id + ' の部屋');
    assert.ok(c.people.some((p) => p.id === c.answer.person), c.id + ' の答えの人');
    for (const id of c.answer.clues) assert.ok(c.clues.some((x) => x.id === id), c.id + ' の答えの手掛かり ' + id);
    for (const k of [c.wrong, c.right]) assert.ok(dialogue.lines[k], k);
    const m = d.maps[c.map], setFlags = [...(m.events || []), ...(m.npcs || [])].flatMap((e) => (e.pages || []).flatMap((p) => Object.keys(p.set?.flags || {})));
    assert.ok(setFlags.includes('mys.' + c.id + '.open'), c.id + '：始まる所がある');
    for (const x of c.clues) assert.ok(setFlags.includes('mys.' + c.id + '.clue.' + x.id), c.id + '：手掛かり ' + x.id + ' を見つける所がある');
  }
});

test('試しの事件：相談を聞くと始まり、調べると手掛かりが増える。まちがえても何も消えず、正しい組み合わせで解ける', () => {
  const c = M.cases.find((x) => x.id === 'demo'), record = createRecord();
  const field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record, flagNote: (k, v) => (v && k.startsWith('mys.demo.clue.') ? 'note:' + k : null) });
  const input = new InputState({ buffer: d.world.inputBuffer });
  const look = (x, y, dir) => { field.warp('test-mystery', x, y, dir); input.pressAction(); run(field, input, 20); const k = field.state.message?.dialogue; field.closeMessage(); return k; };
  assert.equal(look(5, 2, 'up'), 'mystery.demo.before', '相談を聞く前は、手掛かりにならない'); // 樽（5,1）
  assert.equal(activeCases(M.cases, record.flags).length, 0);
  assert.equal(look(2, 4, 'left'), 'mystery.demo.client'); // 相談に来た人（1,4）
  assert.equal(activeCases(M.cases, record.flags).length, 1);
  field.warp('test-mystery', 5, 2, 'up'); input.pressAction(); run(field, input, 20); assert.equal(field.state.message?.dialogue, 'mystery.demo.clue-a'); assert.deepEqual(field.state.message?.notes, ['note:mys.demo.clue.a'], '初めて見つけたときだけ、お知らせ'); field.closeMessage(); // 樽（5,1）
  field.warp('test-mystery', 5, 2, 'up'); input.pressAction(); run(field, input, 20); assert.deepEqual(field.state.message?.notes, [], '二度目はお知らせなし'); field.closeMessage();
  assert.ok(caseState(c, record.flags).found.length >= 1);
  look(4, 5, 'up'); look(4, 2, 'up'); // 食卓（4,4）・戸棚（4,1）
  assert.equal(caseState(c, record.flags).found.length, 3);
  const before = JSON.stringify(record.flags);
  assert.equal(judge(c, record.flags, 'p1', ['a', 'c']), false, '人がちがう');
  assert.equal(judge(c, record.flags, 'p2', ['a']), false, '根拠が足りない');
  assert.equal(judge(c, record.flags, 'p2', ['a', 'b', 'c']), false, '関係ない手掛かりまで');
  assert.equal(JSON.stringify(record.flags), before, 'まちがえても、旗は何も変わらない（調査にもどるだけ）');
  assert.equal(judge(c, record.flags, 'p2', ['c', 'a']), true);
  assert.equal(judge(c, {}, 'p2', ['a', 'c']), false, '見つけていない手掛かりは数えない');
});
