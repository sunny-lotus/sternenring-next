// 古い決まりを消す（2026-12-01 サニー「古い決まりは消していく」）：戦い・メニューの画面（battle/index.html）から、どこでも使われなくなった見た目の決まり（前の連携技のページ lk-* など）を消した。戻ってこないように見張る
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');
const css = html.slice(html.indexOf('<style'), html.indexOf('</style>'));

test('消した見た目の決まりが残っていない', () => {
  for (const c of ['lk-pillars', 'lk-col', 'lk-mgrid', 'lk-mini', 'bk-nodes', 'bk-sys', 'fxbk-core', 'tapagain', 'catlegend', 'cbars', 'csub', 'sticon', 'bk-br', 'cdet', 'itempty', 'mgrid']) {
    assert.doesNotMatch(css, new RegExp('\.' + c + '(?![\w-])'), c);
  }
});

test('まだ使う連携技の顔（lk-f）は残っている', () => {
  assert.match(css, /\.lk-f img\{/);
});

test('見た目の決まりの { と } の数がそろっている（消しかたで壊していない）', () => {
  assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length);
});

test('使われなくなったプログラム（前の浮くスティック bindFloatStick・hasFlag）が戻っていない', () => {
  const controls = readFileSync(new URL('../src/ui/controls.js', import.meta.url), 'utf8');
  const record = readFileSync(new URL('../src/core/record.js', import.meta.url), 'utf8');
  assert.doesNotMatch(controls, /bindFloatStick/);
  assert.doesNotMatch(record, /export const hasFlag/);
  assert.match(controls, /export function bindTouchGestures/, '今の指の操作は残っている');
});
