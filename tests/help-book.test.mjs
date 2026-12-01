// 遊び方の本（2026-12-01）：横向きのスマホで字の入る所が 108px しかなく 26 ページになっていた。素材の名前は本の最後の項目に入れ（消さない）、作る人向けの覚え書きはフィールドでは出さない
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');

test('素材の名前（ライセンスの表示）は、遊び方の本の項目として残っている', () => {
  const help = html.slice(html.indexOf('id="pg-help"'), html.indexOf('</ul>', html.indexOf('id="pg-help"')));
  assert.match(help, /<li class="credit"><b>素材<\/b>：敵イラスト JosephSeraph（opengameart\.org, CC BY 3\.0/);
  assert.doesNotMatch(html, /<p class="credit"/, '本の下にいつも出す形はやめた');
});

test('フィールドから開いた本では、試算モデルの覚え書きを出さない', () => {
  assert.match(html, /body\.field-page #pg-help \.mbody>\.small:first-child\{display:none\}/);
});

test('遊び方の本に、HP・MPの引きつぎと負けたときの決まりがある（素材の前）', () => {
  const i = html.indexOf('<b>HP・MPの引きつぎ</b>'), c = html.indexOf('<li class="credit">');
  assert.ok(i > 0 && i < c);
  assert.match(html.slice(i, c), /ステータス/);
  assert.match(html.slice(i, c), /戦う前にもどる/);
});
