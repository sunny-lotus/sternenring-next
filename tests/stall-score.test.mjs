// 屋台の手伝いの点数（2026-12-05 サニー「ミニゲーム系はみんなスコア的なものが欲しい」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newStall, tick, take, flavor, serve, stallRank, stallTier, PTS_PER_STICK, SPEED_MAX, SPEED_STEP, MISS_PTS } from '../src/core/stall-serve.js';

test('渡した串1本100点＋早さの点（すぐなら150、1秒ごとに10へる）', () => {
  const s = newStall();
  take(s, 'pork'); flavor(s, 'salt'); assert.ok(serve(s, 0));
  assert.equal(s.score, PTS_PER_STICK + SPEED_MAX);
  const s2 = newStall(); tick(s2, 4200); take(s2, 'pork'); flavor(s2, 'salt'); serve(s2, 0);
  assert.equal(s2.gain.speed, SPEED_MAX - 4 * SPEED_STEP);
});

test('まちがえて渡そうとすると30点へる（0より下にはならない）', () => {
  const s = newStall();
  take(s, 'chicken'); flavor(s, 'salt'); assert.equal(serve(s, 0), false);
  assert.equal(s.score, 0); assert.equal(s.mistakes, 1);
  s.score = 100; serve(s, 0); assert.equal(s.score, 100 - MISS_PTS);
});

test('格：見習い・一人前・屋台の名人', () => {
  assert.equal(stallRank(0), '見習い'); assert.equal(stallRank(900), '一人前'); assert.equal(stallRank(1500), '屋台の名人');
  assert.deepEqual([stallTier(10), stallTier(1000), stallTier(1800)], [1, 2, 3]);
});

test('画面：見出しに点数、渡すと「+点」、終わりに点数・格・いちばんの記録（記録は冒険の記録に）', () => {
  const js = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(js.includes('<span class="yt-score" aria-label="点数 ${S.score}点"><b>${S.score}</b>点</span>'));
  assert.ok(js.includes('<b class="yt-gain">+${S.gain.stick + S.gain.speed}'));
  assert.ok(js.includes('<div class="yt-result" role="status">'));
  assert.ok(js.includes("export const YATAI_BEST = 'sr-mini-yatai-best';"));
  assert.ok(main.includes('const yatai = createYatai({ sound, store: /** @type {any} */ (window).SR_RECORD_STORE,'));
});

// 743-6（2026-12-05）：オットーの「手伝っていくか？」も屋台の手伝い。はじめに選ぶ頁（手伝う／また今度）
test('オットーの再プレイは屋台の手伝いを ask で開く。また今度は記録に残さない', () => {
  const js = readFileSync(new URL('../src/ui/yatai.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('setTimeout(() => yatai.open({ ask }), 250);'));
  assert.ok(!main.includes('createKushiyaki'), '古い焼き台ゲームは消した（743-7）');
  assert.ok(js.includes('<p><b>オットー</b>手伝っていくか？</p>'));
  assert.ok(js.includes('data-y="start">手伝う</button>') && js.includes('data-y="later">また今度</button>'));
  assert.ok(main.includes("onDone: () => { if (yatai.state().served) backlog.add("));
});
