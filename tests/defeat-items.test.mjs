// 負けたときの持ち物（2026-12-01 敗北の試し SR.LOSE_RULE='rewind'）：フィールドから開いた戦いで負けたら、戦いの中で使った持ち物は減らさない（戻る）。
// 8135 ?mute=1 で、戦いの中で薬草を2つ使った（3→1）あとに負けて、持ち物が3のままだったことを確かめた（2026-12-01）。その決まりが崩れないように見張る
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ui = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
const data = readFileSync(new URL('../battle/js/data.js', import.meta.url), 'utf8');
const card = readFileSync(new URL('../src/ui/defeat.js', import.meta.url), 'utf8');

test('負けのきまりは rewind', () => {
  assert.match(data, /^SR\.LOSE_RULE = 'rewind';/m);
});

test('rewind で負けたら、使った持ち物を持ち物から減らさない（減らすのは rewind でないときだけ）', () => {
  const line = ui.split('\n').find((l) => l.includes('var usedI ='));
  assert.ok(line, '使った持ち物を数える行がある');
  assert.match(line, /var usedI = rewind \? \[\] :/);
  const adds = ui.split('\n').filter((l) => /SR\.bag\.add\(k, -n\)/.test(l));
  assert.equal(adds.length, 1, '持ち物を減らす所は1か所だけ');
  assert.equal(adds[0], line, 'それは rewind で飛ばす行の中');
});

test('負けの知らせは「使った持ち物は戻り」と書く（「そのまま」だと、減ったままに読めた）', () => {
  assert.match(card, /使った持ち物は戻り/);
  assert.match(ui, /使った持ち物は戻り/);
  assert.doesNotMatch(card + ui, /使った物はそのまま/);
});

test('遊び方の本の「前へ・次へ」は、本の中のボタンだけに反応する（町の地図の data-help＝説明の字で、ページが NaN になって止まっていた）', () => {
  assert.match(ui, /ev\.target\.closest\('#hpager \[data-help\]'\)/);
  assert.doesNotMatch(ui, /ev\.target\.closest\('\[data-help\]'\)/);
  assert.match(ui, /helpPage = Math\.max\(0, Math\.min\(helpPage \|\| 0, pages\.length - 1\)\)/);
});

test('負けの札のボタンは、指で押す画面では高さ44px（667×375 で 36px だった）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /body\.touch-ui #defeat \.df-foot button \{ min-height: 44px;/);
});

test('フィールドの戦いの勝ちの知らせに、フィールドに無い「出撃画面」の案内を出さない', () => {
  assert.match(ui, /res\.learned\.push\(FIELD \? 'HP・MPは次の戦いへ引きつぐ' : 'HP・MPは次の通常戦へ引きつぐ（出撃画面の「休む」で全回復）'\)/);
});

test('ステータスの HP は、引きつぎ中なら「いま / 最大」（保存から毎回読み直す）', () => {
  assert.match(ui, /var carried = null; try \{ carried = JSON\.parse\(SRS\.getItem\('sr-battle-party-v1'\)\); \}/);
  assert.match(ui, /'<dl><dt class="hp">HP<\/dt><dd>' \+ hpNow\(u\) \+ '<\/dd>/);
});

test('ステータスの MP も、引きつぎ中なら「いま / 最大」', () => {
  assert.ok(ui.includes("<dt class=\"m\">MP</dt><dd>' + mpNow(u) + '</dd>"));
  assert.ok(ui.includes('mp: function (u) { var x = carried && carried[u.id];'));
});

test('メニューの最初の頁も、HP・MP は「いま / 最大」（2026-12-05：ステータスと同じ数に）', () => {
  assert.ok(ui.includes(`'<div class="rps"><span class="hp">HP <b>' + N.hp(u) + '</b></span>`));
  assert.ok(ui.includes(`<span class="m">MP <b>' + N.mp(u) + '</b></span>`));
  assert.ok(ui.includes('var N = nowStats(), mem = SR.fieldCtx && SR.fieldCtx.members;'));
});

test('HP が3割以下・倒れている時は、いまの数を赤茶に（2026-12-05）', () => {
  assert.ok(ui.includes(`return (r <= 0.3 ? '<i class="hpl">' + Math.round(r * u.maxHp) + '</i>' : Math.round(r * u.maxHp)) + ' / ' + Math.round(u.maxHp);`));
});
