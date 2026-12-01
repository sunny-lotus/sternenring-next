// まだ仲間でない人の絵はあとから読む（2026-12-01 サニー「読み込みがいろいろ遅い」）：あとに回す3人が台帳にいて、絵の名前がそろっていること・main.js の決め方が仲間の一覧と同じ3人であること
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const L = JSON.parse(readFileSync(new URL('../data/assets.json', import.meta.url), 'utf8'));
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const data = readFileSync(new URL('../src/data.js', import.meta.url), 'utf8');

test('あとに回す3人（フレア・セレナ・リヒト）は台帳（party か cast）にいて、歩き・立ちの絵がある', () => {
  const people = [...(L.party || []), ...(L.cast || [])];
  for (const id of ['flare', 'serena', 'licht']) {
    const p = people.find((x) => x.id === id);
    assert.ok(p, id + ' が台帳にいる');
    for (const k of ['walk', 'idle']) assert.ok(L.assets.some((a) => a.id === p[k]), id + ' の ' + k);
  }
});

test('起動の決め方：仲間に入っていない人だけあとに回し、確かめ用の ?party・?lead・?only では全員先に読む', () => {
  assert.match(main, /let later = \['flare', 'serena', 'licht'\]/);
  assert.match(main, /flags\['join\.' \+ id\]/);
  assert.match(main, /params\.get\('party'\) \|\| params\.get\('lead'\) \|\| params\.get\('only'\)\) later = \[\]/);
  assert.match(main, /loadGameData\(\{ day, charaArt, later \}\)/);
  assert.match(data, /laterPeople\.has\(n\?\.sprite\)/, '地図にいる（宿の部屋など）ときは、入る前に読む');
});

test('話の途中で仲間に入ったら（旗が変わったら）、その場で隊列を組み直す', () => {
  assert.match(main, /onRecordChange: \(\) => \{ saver\.schedule\(\); onJoinCheck\(\); \}/);
  assert.match(main, /onJoinCheck = \(\) => \{ const s = joinedIds\(\)\.join\(\); if \(s === joinedSig\) return; joinedSig = s; onPartyMode\?\.\(\); \}/);
  const field = readFileSync(new URL('../src/core/field.js', import.meta.url), 'utf8');
  const sets = field.split('\n').filter((l) => /applyEffects\((data\.)?rec(ord)?,/.test(l)).length;
  const calls = (field.match(/data\.onRecordChange\?\.\(\)/g) || []).length;
  assert.ok(sets >= 3 && calls >= sets, `旗を書く所（${sets}）のあとに、みな知らせがある（${calls}）`);
});
