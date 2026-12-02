import test from 'node:test';
import assert from 'node:assert/strict';
import { setStoryAt, storyNow, STORY_STEPS, STORY_LABELS } from '../src/core/story-at.js';
import { readFileSync } from 'node:fs';

const done = () => ({ 'story.norn.meal': true, 'story.norn.alarm': true, 'story.norn.saved': true, 'story.norn.asked': true, 'story.norn.witness': true, 'story.norn.cloth': true, 'story.norn.chase': true, 'story.norn.merchant': true, 'story.norn.gate': true,
  'mys.norn-elze.open': true, 'mys.norn-elze.clue.p1': true, 'mys.norn-elze.q.who': true, 'mys.norn-elze.solved': true, 'mys.norn-elze.migrated2': true, 'book.norn-elze.heard.w1': true, 'story.erde.road': true, 'story.erde.won': true, 'prologue.seen': true });

test('物語の初めに戻すと、謎を解いた旗も消える（オットーが「俺が行く」と言わない。2026-12-02 サニー）', () => {
  const f = done(); assert.equal(setStoryAt(f, 'before'), true);
  assert.deepEqual(Object.keys(f).sort(), ['mys.norn-elze.migrated2', 'prologue.seen']);
});

test('「聞いた」に戻すと、手掛かりは残し、解けた・答えた問い・門・西の道は消える', () => {
  const f = done(); setStoryAt(f, 'cloth');
  assert.ok(f['mys.norn-elze.clue.p1'] && f['book.norn-elze.heard.w1'] && f['story.norn.cloth']);
  assert.ok(!f['mys.norn-elze.solved'] && !f['mys.norn-elze.q.who'] && !f['story.norn.gate'] && !f['story.norn.chase'] && !f['story.erde.road']);
});

test('「追跡」に戻すと、謎は解けたまま、エルデの旗だけ消える', () => {
  const f = done(); setStoryAt(f, 'chase');
  assert.ok(f['mys.norn-elze.solved'] && f['story.norn.gate'] && f['story.norn.chase'] && !f['story.norn.ended']);
  assert.ok(!f['story.erde.road'] && !f['story.erde.won']);
});

test('知らない区切りは何もしない', () => {
  const f = done(); assert.equal(setStoryAt(f, 'nope'), false); assert.deepEqual(f, done());
});

test('いまの物語の時（開発者メニューで印をつける所）', () => {
  assert.equal(storyNow({}), 'before');
  const f = done(); assert.equal(storyNow(f), 'chase');
  setStoryAt(f, 'saved'); assert.equal(storyNow(f), 'saved');
});

test('物語の時を変えて読み直した後、「物語の時：〜にしました」と知らせる（呼び名は開発者メニューの札と同じ）', () => {
  for (const k of ['before', ...STORY_STEPS]) assert.ok(STORY_LABELS[k], k);
  const ui = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8'), m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const [k, v] of Object.entries(STORY_LABELS)) assert.ok(ui.includes("['" + k + "', '" + v + "']"), k);
  assert.ok(m.includes("record.store['sr-dev-story-note'] = String(m.value)") && m.includes("delete record.store['sr-dev-story-note']"));
});
