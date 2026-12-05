// 本の謎（2026-11-30 BOOK-PUZZLE-PRODUCTION）：作例「見習い鍵番の観察帳」
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookState, choose, fits, uniqueAnswer } from '../src/core/book-puzzle.js';

const B = JSON.parse(readFileSync(new URL('../data/books.json', import.meta.url), 'utf8'));

test('本の謎の定義：正解はひとつ、どの手掛かりも特徴の表にある', () => {
  for (const b of B.books.filter((x) => !x.map)) { /* 地図に出来事を置く本（第1章 v07）は vn-scenes.test.mjs で確かめる */
    assert.ok(uniqueAnswer(b), b.id + '：三つの特徴がそろう物がひとつだけ');
    for (const w of b.witnesses) assert.ok(b.traits[w.clue] || (b.story && w.kind === 'thing'), b.id + ' ' + w.id); /* 物語の本の「物」（盆）は、聞くことだけが要る手掛かり（特徴の表に無くてよい。2026-12-01） */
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

test('仕分け帳（Claude の自作）：三人の話をそろえて手紙5で解け、ほかの手紙はまちがい', () => {
  const b = B.books.find((x) => x.id === 'sorting'), flags = {};
  for (const w of b.witnesses) flags['book.sorting.heard.' + w.id] = true;
  for (const o of b.objects) if (o.id !== 'l5') assert.equal(choose(b, flags, o.id).say, b.wrong, o.id);
  const r = choose(b, flags, 'l5'); assert.ok(r.ok); assert.ok(r.set['skill.preview_sorting']);
  for (const c of Object.keys(b.traits)) assert.ok(b.objects.filter((o) => fits(b, o, c)).length >= 2, c + ' だけでは決まらない（重ねる意味がある）');
});

test('帽子帳（追加の新作1・Claude の自作）：二人の話とかばんの刺しゅうで帽子1。手がかりを一つ・二つ重ねただけでは決まらない', () => {
  const b = B.books.find((x) => x.id === 'hats'), flags = {};
  assert.ok(b.witnesses.some((w) => w.kind === 'thing'), '手がかりの一つは持ち物から');
  const clues = Object.keys(b.traits);
  for (let n = 1; n < clues.length; n++) {
    const combos = n === 1 ? clues.map((c) => [c]) : clues.map((c) => clues.filter((d) => d !== c));
    for (const cs of combos) assert.ok(b.objects.filter((o) => cs.every((c) => fits(b, o, c))).length >= 2, cs.join('+') + ' だけでは決まらない');
  }
  assert.equal(choose(b, flags, 'h1').say, b.needMore, '手がかりを見る前');
  for (const w of b.witnesses) flags['book.hats.heard.' + w.id] = true;
  for (const o of b.objects) if (o.id !== 'h1') assert.equal(choose(b, flags, o.id).say, b.wrong, o.id);
  const r = choose(b, flags, 'h1'); assert.ok(r.ok); assert.ok(r.set['skill.preview_belongings']);
});

test('猫の見張り帳（追加の新作2・一人だけ思いちがい）：四つ全部に合う猫はなく、思いちがいを一人ずつ置くと w4 のときだけ猫1', async () => {
  const { matchesAnswer } = await import('../src/core/book-puzzle.js');
  const b = B.books.find((x) => x.id === 'cats'), flags = {}, cl = b.answer.requiredClues;
  assert.equal(b.answer.mode, 'oneWrong');
  assert.equal(b.objects.filter((o) => cl.every((c) => fits(b, o, c))).length, 0, '全部に合う猫はいない');
  const byWrong = cl.map((w) => b.objects.filter((o) => cl.every((c) => (c === w ? !fits(b, o, c) : fits(b, o, c)))).map((o) => o.id));
  assert.deepEqual(byWrong, [[], [], [], ['c1']], 'w4（しま模様）がまちがいのときだけ、猫1に決まる');
  assert.deepEqual(b.objects.filter((o) => matchesAnswer(b, o)).map((o) => o.id), ['c1']);
  assert.equal(choose(b, flags, 'c1').say, b.needMore);
  for (const w of b.witnesses) flags['book.cats.heard.' + w.id] = true;
  for (const o of b.objects) if (o.id !== 'c1') assert.equal(choose(b, flags, o.id).say, b.wrong, o.id);
  const r = choose(b, flags, 'c1'); assert.ok(r.ok); assert.ok(r.set['skill.preview_discrepancy']);
});

test('名札を2行に折る所：「・済」は名前と分けて下へ、長い名前は「の」の後。言葉の途中で折らない（2026-12-04）', async () => {
  const { splitTag } = await import('../src/ui/book-puzzle.js');
  assert.deepEqual(splitTag('持ち主の女の子'), ['持ち主の', '女の子']);
  assert.deepEqual(splitTag('持ち主の女の子・済'), ['持ち主の', '女の子', '済']);
  assert.deepEqual(splitTag('となりの見習い・済'), ['となりの', '見習い', '済']);
  assert.deepEqual(splitTag('おばあさん'), ['おばあさん']);
  assert.deepEqual(splitTag('配達の子・済'), ['配達の子', '済']); /* 短い名前は途中で折らない（配達の／子・済 にしない） */
  assert.deepEqual(splitTag('待っていた客・済'), ['待っていた客', '済']);
  assert.deepEqual(splitTag('かばん・済'), ['かばん', '済']); /* 「・済」だけの行は作らず、点を取って下へ */
});
