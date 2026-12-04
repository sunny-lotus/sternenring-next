// 画面に出す地名から、作り手の書き込みを外す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { shownTitle } from '../src/ui/place-card.js';

test('作り手の括弧書きは外し、説明の括弧は残す', () => {
  assert.equal(shownTitle('ノルン・家の中（仮）'), 'ノルン・家の中');
  assert.equal(shownTitle('ノルン・家の中・台所（仮・無人）'), 'ノルン・家の中・台所');
  assert.equal(shownTitle('ノルン・家の中・レミーの部屋（2階）（仮・無人）'), 'ノルン・家の中・レミーの部屋（2階）');
  assert.equal(shownTitle('エルデ森林・森の奥の家（試し）'), 'エルデ森林・森の奥の家');
  assert.equal(shownTitle('貸道具店（推理の試作・仮）'), '貸道具店');
  assert.equal(shownTitle('王道（東の壁 案B：低い壁と木）'), '王道');
  assert.equal(shownTitle('ノルン・北東（交易と荷）'), 'ノルン・北東（交易と荷）');
});

test('いまの地図の題に、作り手の書き込みが画面に残らない', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const dir = new URL('../data/maps/', import.meta.url);
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json'))) {
    const m = JSON.parse(await readFile(new URL(f, dir), 'utf8'));
    if (typeof m.title === 'string') assert.doesNotMatch(shownTitle(m.title), /仮|試し|試作/, f);
  }
});
