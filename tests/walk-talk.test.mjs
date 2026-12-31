// 歩きながらの掛け合いとヴォルトのヒント（2026-12-31 改善案B2・B4・B5・C7）
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { pickTalk, hintLine, readMs } from '../src/core/walk-talk.js';
const D = JSON.parse(readFileSync(new URL('../data/walk-talk.json', import.meta.url), 'utf8')), Q = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
const party = ['nacht', 'volt'], at = (mapId, flags, steps = 99, p = party) => pickTalk(D, { mapId, flags, steps, party: p })?.id ?? null;
test('掛け合いは1回ずつ。さがしている間の町・王道・草原では話さない。森では話す', () => {
  assert.equal(at('norn-inn-street', {}), 'fes-1'); assert.equal(at('norn-inn-street', {}, 3), null); assert.equal(at('norn-inn-street', { 'walk.fes-1': true }), 'fes-2');
  const look = { 'story.norn.alarm': true, 'story.norn.asked': true };
  for (const m of ['norn-inn-street', 'norn-kingsroad', 'meadow-c']) assert.equal(at(m, look), null, m);
  assert.equal(at('erde-c3', look), 'for-1'); assert.equal(at('norn-kingsroad-a1', { ...look, 'story.norn.ended': true }), 'road-1');
  assert.equal(at('norn-inn-street', {}, 99, ['nacht']), null, 'ヴォルトがいなければ話さない');
});
test('男に追いつく前の話は、道をふさぐ魔獣を退けてから、追いつくまで', () => {
  const f = { 'story.norn.alarm': true, 'story.erde.fought': true };
  assert.equal(at('erde-mori-3', f), 'before-man'); assert.notEqual(at('erde-mori-3', { ...f, 'story.erde.caught': true }), 'before-man');
});
test('ヒントは目当ての段がある所だけ。3回目より先は3つ目のまま、いる所で言い方が変わる', () => {
  for (const h of D.hints) { assert.ok(Q.main.steps.some((s) => s.flag === h.step), h.step); assert.ok(h.lines.length >= 1 && h.lines.length <= 3); assert.ok(hintLine(D, h.step, 9, 'x', {})); } // 道があわなくなった言葉は外してよい（森が6部屋になり、「迷路を北へ」を外した）
  assert.equal(hintLine(D, 'story.norn.meal', 0, 'x', {}), null); assert.equal(hintLine(D, null, 0, 'x', {}), null);
  assert.equal(hintLine(D, 'story.erde.caught', 9, 'x', {}), hintLine(D, 'story.erde.caught', 2, 'x', {}));
  assert.notEqual(hintLine(D, 'story.erde.road', 1, 'norn-west-street', {}), hintLine(D, 'story.erde.road', 1, 'norn-inn-street', {}));
  assert.ok(readMs('あ'.repeat(20)) > readMs('あ'));
});
