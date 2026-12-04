// 技の書・魔法（共通の木）：星を選ぶ前は、いま覚えられる星、なければ経験値がいちばん近い星を右の紙に出す（2026-12-04 自動改善）。選んだ状態（lo.sel）は変えない
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('魔法の木：つぎに覚える星を見せる', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /if \(!sn && FIELD\) \{ var nx = SR\.ctree\.filter/);
  assert.ok(ui.includes('/経験値あと(\\d+)/.exec(w)'));
  assert.match(ui, /snNext = nx\.k < 0 \? 'いま覚えられる星' : 'つぎに覚える星'/);
  assert.doesNotMatch(ui, /if \(!sn && FIELD\)[^\n]*lo\.sel =/); // 選んだ状態は変えない
});

test('魔法の木：つぎに覚える星を出した時も、見方と動かし方は下に閉じて残す', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes(`SR.skillCard(sn.id, id) + (snNext ? '<div class="small bk-tip bk-howto"><details><summary data-nav>見方と動かし方</summary>`));
});

test('刀剣術などの技の札：札を選ぶ前は、覚えている最初の技の説明を出す（フィールドだけ）', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('SR.skills[lo.pick].owner === id ? lo.pick : (FIELD ? uni.filter(function (s) { return G.hasU(id, s); })[0] || null : null);'));
});
