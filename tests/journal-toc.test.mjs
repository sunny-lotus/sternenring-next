// 手記の目次（2026-12-05 サニー「目次みたいにしてほしい・本棚のボタンいらない・旅の手記（クエスト）・ミニゲームの手記（仮）・謎解きの手記・戦いの手記（再戦ができる）」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const ui = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const field = readFileSync(new URL('../src/core/field.js', import.meta.url), 'utf8');

test('手記は目次から：4つの章', () => {
  assert.ok(ui.includes("var JCH = [['trip', '旅の手記'], ['mini', 'ミニゲームの手記（仮）'], ['nazo', '謎解きの手記'], ['fight', '戦いの手記']];"));
  assert.ok(ui.includes('<ol class="jtoc">'));
  assert.ok(ui.includes('data-jt="toc">目次へ</button>'));
});

test('旅の手記には本の謎・短編を出さない（謎解きの手記へ）', () => {
  assert.ok(ui.includes("q.kind === 'sub' && !/^(book|case):/.test(q.id || '')"));
});

test('戦いの手記：勝った戦いを覚えて、再戦は物語の旗を立てない', () => {
  assert.ok(field.includes("['fought.' + b.battle]: true"));
  assert.ok(field.includes("state.battle = { id: 'rematch', battle, mapId: state.mapId, random: true };"));
  assert.ok(main.includes("else if (kind === 'fight') setTimeout(() => field.dev.rematch(id), 550);"));
});

test('ミニゲームから戻ると、手記のミニゲームの章へ', () => {
  assert.ok(main.includes("if (fromJournal) { journalAt = fromJournal; fromJournal = ''; setTimeout(() => openStatus('quest'), 300); return; }"));
});

test('目次の章ごとに絵（ぱっと見で分かる。2026-12-05 サニー）', () => {
  assert.ok(ui.includes("var JIC = { trip: '../assets/ui/journal/journey.webp', mini: '../assets/ui/journal/minigames.webp', nazo: '../assets/ui/journal/mystery.webp', fight: '../assets/ui/journal/battle.webp' };"), '美術室の章の扉絵（769）');
  for (const n of ['journey', 'minigames', 'mystery', 'battle']) assert.ok(existsSync(new URL('../assets/ui/journal/' + n + '.webp', import.meta.url)), n);
  assert.ok(ui.includes('<span class="jic" aria-hidden="true">'));
});
