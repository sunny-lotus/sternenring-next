// 串焼き屋の手伝い（2026-12-01 第1章 v02）：練習1組＋客4組。取り違えても先へ進まず渡し直せる。全部渡すと終わる。会話の行に mini がある
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORDERS, serve, wrongSay, endSay } from '../src/ui/kushiyaki.js';
import { resolveTalk } from '../src/core/talk.js';

test('串焼き屋の手伝い：まちがえても同じ客のまま（減点なし）、正しく渡すと次へ、最後で終わる', () => {
  assert.ok(ORDERS[0].practice, 'はじめはエルゼと練習');
  let at = 0;
  assert.deepEqual(serve(at, ORDERS[0].n === 1 ? 2 : 1), { ok: false, next: 0, done: false });
  for (const o of ORDERS) { const r = serve(at, o.n); assert.ok(r.ok); at = r.next; }
  assert.equal(at, ORDERS.length); assert.ok(serve(ORDERS.length - 1, ORDERS[ORDERS.length - 1].n).done);
  assert.match(wrongSay(3), /三本/);
});

test('第1章の交流の会話に、手伝いのミニゲームの行がある（会話の途中で開く）', () => {
  const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
  const lines = resolveTalk(D.lines['story.norn.1-3']);
  const i = lines.findIndex((l) => l.mini === 'kushiyaki');
  assert.ok(i > 0 && i < lines.length - 1, 'ミニゲームのあとにも会話が続く');
});

test('終わりのひとこと：はじめての回は「まだ続く」、章のあとの再プレイは「助かった」（2026-12-01 通しで、台本のすぐあとの「助かった」と重なっていた）', () => {
  assert.doesNotMatch(endSay(false), /助かった/);
  assert.match(endSay(true), /助かった/);
});

test('第1章の結末の最後の行は、章の終わりの札（mini: chapter-end）。会話の文字（第1章）も渡る（2026-12-01）', () => {
  const D = JSON.parse(readFileSync(new URL('../data/dialogue.json', import.meta.url), 'utf8'));
  const lines = resolveTalk(D.lines['story.norn.8']);
  const last = lines[lines.length - 1];
  assert.equal(last.mini, 'chapter-end'); assert.equal(last.chapter, '第1章');
});
