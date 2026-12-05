// 推理を先に解いたとき、ルッツ・ヘルガの話を聞く段が残らない（2026-12-05 サニー「ルッツとヘルガにじかに話を聞きに行くクエストが残っている？」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { questList } from '../src/core/quests.js';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const quests = J('data/quests.json');
const base = { 'story.norn.meal': true, 'story.norn.alarm': true, 'story.norn.saved': true, 'story.norn.asked': true, 'mys.norn-elze.clue.tray': true };

test('謎が解けたら、聞きこみの段（ルッツ・ヘルガ）は済み。目当ては「オットーに知らせる」', () => {
  const m = questList({ ...base, 'mys.norn-elze.solved': true }, quests)[0];
  assert.equal(m.goal, 'オットーに知らせる');
  assert.ok(m.done.includes('二人の話を聞き、包みはエルゼが持ち出した物と分かった。'));
});

test('森へ進んだあとも、聞きこみの段は残らない', () => {
  const m = questList({ ...base, 'mys.norn-elze.solved': true, 'story.norn.chase': true }, quests)[0];
  assert.equal(m.goal, '西門を出て、森の道で跡を追う');
});

test('まだ謎が解けていなければ、聞きこみの段のまま（1／3 など）', () => {
  const m = questList({ ...base, 'story.norn.merchant': true }, quests)[0];
  assert.match(m.goal, /^話を聞き、拾った包みを確かめる（2／3）$/);
});

test('謎が解けたら、ルッツ・ヘルガの話の頁（羽根ペンのしるし）は出ない', () => {
  const m = J('data/maps/norn-inn-street.json');
  for (const id of ['life-st-merchant', 'life-st-woman']) {
    const pg = m.npcs.find((n) => n.id === id).pages[0];
    assert.equal(pg.mark, true);
    assert.equal(pg.when.flags['mys.norn-elze.solved'], false, id);
    assert.equal(pg.when.flags['story.norn.chase'], false, id);
  }
});
