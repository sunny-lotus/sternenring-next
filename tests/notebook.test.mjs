// 人物帳・図鑑・本のきれはし・頼みごと（2026-12-31 改善案B7・B9・C9）
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync } from 'node:fs';
import { notebookPages, metFlag } from '../src/core/notebook.js'; import { questList } from '../src/core/quests.js'; import { pickPage } from '../src/core/record.js';
const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8')), N = J('data/notebook.json'), Q = J('data/quests.json'), M = J('data/maps.all.json'), L = J('data/dialogue.json').lines;
const ids = (f) => notebookPages(N, f).people.map((p) => p.id);
test('人物帳は、会った人だけ。出来事を見たあとに一行ふえる', () => {
  assert.deepEqual(ids({}), ['nacht', 'volt']); assert.ok(ids({ 'met.life-st-child': true }).includes('life-st-child')); assert.ok(!ids({ 'story.erde.caught': true }).includes('story-man'));
  const otto = (f) => notebookPages(N, { 'story.norn.meal': true, ...f }).people.find((p) => p.id === 'story-otto').lines.length; assert.equal(otto({}), 2); assert.equal(otto({ 'story.norn.ended': true }), 3);
  assert.equal(metFlag(N, 'npc:life-st-elder'), 'met.life-st-elder'); assert.equal(metFlag(N, 'npc:nobody'), null); assert.equal(metFlag(N, 'counter'), null);
});
test('名前の決まっていない魔獣は図鑑に出ない。絵のファイルはある', () => {
  const all = notebookPages(N, { 'story.norn.saved': true, 'fought.ch1swarm': true, 'fought.ch1first': true, 'fought.ch1normal': true }).beasts; assert.deepEqual(all.map((b) => b.name), ['星獣', '子獣']);
  for (const p of [...all.map((b) => b.image), ...N.scraps.map((s) => s.paper), ...N.people.map((p) => p.chibi).filter(Boolean)]) assert.ok(existsSync(new URL('../' + p, import.meta.url)), p);
});
test('きれはしは、拾える所が1つずつある', () => { for (const s of N.scraps) assert.equal(Object.values(M).flatMap((m) => m.events || []).filter((e) => e.sparkle?.flag === s.flag).length, 1, s.id); });
test('頼みごと：昼の通りでも夜の家と宿でも、引き受ける→伝える→お礼。お礼は一度だけ', () => {
  const pages = (map, id, night) => M[map].npcs.find((n) => n.id === id && !!n.night === night).pages, sub = (f) => questList(f, Q).find((q) => q.id === 'errand-ate');
  for (const [km, hm, night] of [['norn-inn-street', 'norn-inn-street', false], ['silver-deer-1f', 'norn-house-plaza-02', true]]) {
    const rec = { flags: { 'story.norn.ended': true, 'life.st-waiter.ended': true, 'life.st-woman.ended': true, 'life.st-waiter': true, 'life.st-woman': true, 'story.norn.asked': true, 'story.norn.witness': true, 'story.norn.chase': true } }, K = () => pickPage(rec, pages(km, 'life-st-waiter', night)), H = () => pickPage(rec, pages(hm, 'life-st-woman', night)), idle = K().dialogue;
    assert.ok(!/errand/.test(idle)); rec.flags['scene.day01'] = true; assert.equal(K().dialogue, 'life.errand-ate.ask'); assert.ok(!/errand/.test(H().dialogue)); assert.equal(sub(rec.flags), undefined);
    Object.assign(rec.flags, L['life.errand-ate.yes'].lines.at(-1).set); assert.equal(sub(rec.flags).state, 'doing'); assert.ok(!/errand/.test(K().dialogue));
    assert.equal(H().dialogue, 'life.errand-ate.tell'); Object.assign(rec.flags, H().set.flags); assert.ok(!/errand/.test(H().dialogue));
    assert.deepEqual(K().give, { gold: 20 }); Object.assign(rec.flags, K().set.flags); assert.equal(K().dialogue, idle); assert.equal(sub(rec.flags).state, 'done');
  }
});
import { resolveTalk } from '../src/core/talk.js';
test('紙・品物・一枚絵は、会話の行といっしょに画面まで届く', () => {
  const r = (k) => resolveTalk(L[k], { party: ['nacht', 'volt'], key: k, last: {} }); assert.ok(r('scrap.road')[0].paper); assert.ok(r('life.keep-tally')[0].thing); for (const [k, n] of [['story.norn.5b', 1], ['story.erde.5', 4], ['story.norn.8', 2]]) assert.equal(r(k).filter((x) => x.cg).length, n, k); assert.ok(r('life.errand-ate.yes').at(-1).log);
});
