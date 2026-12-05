// 戦いの案内は森ではじめての戦いで一度だけ（台本 v07 CH1-04D。2026-12-06）
import test from 'node:test';
import assert from 'node:assert/strict';
import { battleTut } from '../src/core/battle-tut.js';

test('森ではじめてのランダムの戦いが、魔獣1体の案内つきの戦い。そのあとの通せんぼの魔獣は案内なし', () => {
  const f = {}, r = { id: 'random', battle: 'ch1swarm' };
  assert.equal(battleTut(r, f, true), 'first'); assert.equal(r.battle, 'ch1first'); assert.equal(f['tut.first'], true);
  assert.equal(battleTut({ id: 'erde-tutorial', battle: 'ch1first' }, f, true), '', '案内は一度だけ');
  const r2 = { id: 'random', battle: 'ch1normal' }; assert.equal(battleTut(r2, f, true), ''); assert.equal(r2.battle, 'ch1normal', '二度目からはふつうの戦い');
});

test('森で戦わずにブックヌックへ来たら、通せんぼの魔獣で案内。町の戦い・再戦では出さない。男との戦いの案内はいつも', () => {
  const f = {};
  assert.equal(battleTut({ id: 'random', battle: 'normal' }, f, false), '', '森でない所のランダム');
  assert.equal(battleTut({ id: 'rematch', battle: 'ch1normal' }, f, true), '', '手記からの再戦');
  assert.equal(battleTut({ id: 'erde-tutorial', battle: 'ch1first' }, f, true), 'first');
  assert.equal(battleTut({ id: 'erde-boss', battle: 'ch1man' }, f, true), 'boss');
});

test('男との戦いの案内は、はじめは全部、逃げて戦い直すときは短く（2026-12-06 キュー763「2回目からは短く」）', () => {
  const f = {};
  assert.equal(battleTut({ id: 'erde-boss', battle: 'ch1man' }, f, true), 'boss');
  assert.equal(battleTut({ id: 'erde-boss', battle: 'ch1man' }, f, true), 'boss-short');
  assert.equal(battleTut({ id: 'erde-boss', battle: 'ch1man' }, f, true), 'boss-short', '3回目からも短いまま');
});
