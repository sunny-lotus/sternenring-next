// 第1章はチュートリアル：回復しなくても楽勝（2026-12-05 サニー「そもそも第１章はチュートリアルだから、回復しなくても楽勝にしてほしい」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const src = readFileSync(new URL('../battle/js/data.js', import.meta.url), 'utf8');

test('エルデ森林のランダムの戦いと、はじめの戦いは、第1章用（ch1normal・ch1swarm）', () => {
  for (const f of ['erde-deep', 'erde-forest-east', 'erde-forest-fork']) assert.deepEqual(J(`data/maps/${f}.json`).randomEncounters.battles, ['ch1normal', 'ch1swarm'], f);
  const bn = J('data/maps/erde-bn1.json'), foe = (bn.encounters || []).find((e) => e.id === 'erde-tutorial');
  assert.equal(foe?.battle, 'ch1first', 'はじめての戦いは魔獣1体（2026-12-05 サニー）。v07：ブックヌックの入口の通せんぼ（2026-12-06）');
  assert.equal(J('data/maps.all.json')['erde-forest-fork'].randomEncounters.battles[0], 'ch1normal');
});

test('第1章用の戦いは、敵の攻撃だけ 0.35 倍（ほかの章の通常戦はそのまま）', () => {
  assert.equal((src.match(/atk: 0\.35/g) || []).length, 2);
  assert.ok(src.includes("E.ch1normal = Object.assign({}, E.normal,"));
  assert.ok(src.includes("E.ch1swarm = Object.assign({}, E.swarm,"));
});
