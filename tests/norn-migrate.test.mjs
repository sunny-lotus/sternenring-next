// 第1章の推理「エルゼはどこへ」：前の版の途中の記録の移しかえ（2026-12-01 シナリオ室 STORY-CH1-STRUCTURE-NOTE revision7 の A・B・C）と、そろう前の answer
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { migrateNornElze, answer } from '../src/core/mystery.js';
import { pickPage } from '../src/core/record.js';

const J = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const CASE = J('../data/mysteries.json').cases.find((c) => c.id === 'norn-elze');
const MAP = J('../data/maps/norn-inn-street.json');
const npc = (id) => [...MAP.npcs, ...MAP.events].find((n) => n.id === id);
const page = (flags, id) => pickPage({ flags }, npc(id).pages)?.dialogue || null;
const BASE = { 'story.norn.meal': true, 'story.norn.alarm': true, 'story.norn.saved': true, 'story.norn.asked': true, 'mys.norn-elze.open': true, 'mys.norn-elze.clue.p1': true };

test('A：前の版でルッツの話（行き先なし）を聞いた未解決の記録 → ルッツの今の話をもう一度聞け、行き先（gate）がそろう', () => {
  const f = { ...BASE, 'story.norn.merchant': true, 'mys.norn-elze.clue.merchant': true };
  assert.equal(migrateNornElze(f), true);
  assert.equal(page(f, 'life-st-merchant'), 'story.norn.6m');
  const set = npc('life-st-merchant').pages.find((p) => p.dialogue === 'story.norn.6m').set.flags;
  assert.equal(set['mys.norn-elze.clue.gate'], true);
});

test('B：前の版で盆を拾った（拾っただけで tray）未解決の記録 → tray を外し、オットーに確かめる会話が出る。確かめる前は答えられない', () => {
  const f = { ...BASE, 'story.norn.cloth': true, 'mys.norn-elze.clue.tray': true };
  migrateNornElze(f);
  assert.ok(!f['mys.norn-elze.clue.tray']);
  assert.equal(page(f, 'story-otto'), 'story.norn.6c-tray');
  assert.equal(answer(CASE, f, 'west').ok, false);
});

test('C：前の版でヘルガの話（行き先も込み）を聞いた未解決の記録 → ヘルガの今の話（白い布・盾）を聞き直せ、ヘルガ由来の gate は外れる', () => {
  const f = { ...BASE, 'story.norn.witness': true, 'mys.norn-elze.clue.witness': true, 'mys.norn-elze.clue.gate': true };
  migrateNornElze(f);
  assert.equal(page(f, 'life-st-woman'), 'story.norn.6b');
  assert.ok(!f['mys.norn-elze.clue.gate']);
});

test('今の版で聞いた・確かめた記録（r2 の印あり）は何も外さない。読み直しても二度と外さない', () => {
  const f = { ...BASE, 'story.norn.merchant': true, 'mys.norn-elze.clue.merchant': true, 'mys.norn-elze.clue.gate': true, 'mys.norn-elze.r2.merchant': true, 'story.norn.cloth': true, 'mys.norn-elze.clue.tray': true, 'mys.norn-elze.r2.tray': true };
  const before = { ...f };
  migrateNornElze(f);
  for (const k of Object.keys(before)) assert.equal(f[k], before[k], k);
  const g = { ...BASE, 'story.norn.merchant': true }; migrateNornElze(g); g['story.norn.merchant'] = true; /* 聞き直した（今の版の印は付かなかったとしても） */
  assert.equal(migrateNornElze(g), false); assert.equal(g['story.norn.merchant'], true);
});

test('解けた・託された・章を終えた記録はそのまま（巻き戻さない）。新しい記録（まだ始まっていない）も何もしない', () => {
  for (const extra of [{ 'mys.norn-elze.solved': true }, { 'story.norn.chase': true }, { 'story.norn.ended': true }]) {
    const f = { ...BASE, ...extra, 'story.norn.witness': true, 'mys.norn-elze.clue.witness': true, 'mys.norn-elze.clue.gate': true, 'mys.norn-elze.clue.tray': true };
    const before = { ...f };
    assert.equal(migrateNornElze(f), false); assert.deepEqual(f, before);
  }
  const n = {}; assert.equal(migrateNornElze(n), false); assert.deepEqual(n, {});
});

test('そろう前は、画面以外の入口（answer）でも、まちがいの言葉（まだ聞いていない話）を返さない。そろえば正答「まず西門の方を確かめる」で解ける', () => {
  const f = { ...BASE };
  for (const o of ['plaza', 'west', 'inn']) { const r = answer(CASE, f, o); assert.equal(r.ok, false); assert.equal(r.wrong, CASE.generic); }
  for (const k of ['merchant', 'gate', 'witness', 'tray']) f['mys.norn-elze.clue.' + k] = true;
  assert.equal(answer(CASE, f, 'plaza').wrong, 'mystery.norn-elze.wrong-plaza');
  const ok = CASE.questions[0].options.find((o) => o.ok); assert.equal(ok.label, '荷を奪った男に人質にされた。まず西門の方を確かめる');
  assert.equal(answer(CASE, f, 'west').done, true);
});
