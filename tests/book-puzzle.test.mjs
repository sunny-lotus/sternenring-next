// 本の謎（2026-11-30 BOOK-PUZZLE-PRODUCTION）：作例「見習い鍵番の観察帳」
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookState, choose, fits, uniqueAnswer } from '../src/core/book-puzzle.js';

const B = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8'));

test('本の謎の定義：正解はひとつ、どの手掛かりも特徴の表にある', () => {
  for (const b of B.books) {
    assert.ok(uniqueAnswer(b), b.id + '：三つの特徴がそろう物がひとつだけ');
    for (const w of b.witnesses) assert.ok(b.traits[w.clue], b.id + ' ' + w.id);
    for (const c of b.answer.requiredClues) assert.ok(b.witnesses.some((w) => w.clue === c), b.id + '：' + c + ' を話す人がいる');
  }
});

test('観察帳：話を聞くまでは正しい鍵でも解けない。まちがえても旗は変わらない。解けると技を一度だけ覚える', () => {
  const b = B.books.find((x) => x.id === 'observe'), flags = {};
  assert.equal(choose(b, flags, 'k1').say, b.needMore, '話を聞く前');
  assert.equal(choose(b, flags, 'k4').say, b.wrong, '丸い輪・三つの歯でも布が無い');
  for (const w of b.witnesses.slice(0, 2)) flags['book.observe.heard.' + w.id] = true;
  assert.equal(choose(b, flags, 'k1').say, b.needMore, '二人だけ');
  const before = JSON.stringify(flags);
  choose(b, flags, 'k2'); choose(b, flags, 'k6');
  assert.equal(JSON.stringify(flags), before);
  flags['book.observe.heard.w3'] = true;
  assert.deepEqual(bookState(b, flags).clues.sort(), ['cloth', 'round', 'three']);
  const r = choose(b, flags, 'k1'); assert.ok(r.ok); Object.assign(flags, r.set);
  assert.ok(bookState(b, flags).solved && bookState(b, flags).learned);
  assert.ok(!('skill.preview_observation' in (choose(b, flags, 'k1').set || {})), '技は一度だけ');
  assert.ok(fits(b, b.objects[0], 'round') && !fits(b, b.objects[2], 'round'));
});
