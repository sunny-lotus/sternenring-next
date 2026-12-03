import test from 'node:test';
import assert from 'node:assert/strict';
import { bubbleX } from '../src/core/bubble-place.js';

test('吹き出し：まん中の人はそのまま、しっぽのずれ0', () => {
  assert.deepEqual(bubbleX(844, 374, 422), { cx: 422, dx: 0 });
});
test('吹き出し：左はしの人では画面の中に収まり、しっぽが話す人の方へ寄る', () => {
  const { cx, dx } = bubbleX(844, 374, 20);
  assert.ok(cx - 374 / 2 >= 0, '左のはしが画面の外に出ない');
  assert.ok(dx < 0, 'しっぽは左へ');
  assert.ok(cx + dx - 20 <= 40, 'しっぽの先が話す人の近く');
});
test('吹き出し：右はしの人でも画面の中に収まる', () => {
  const { cx, dx } = bubbleX(844, 374, 830);
  assert.ok(cx + 374 / 2 <= 844);
  assert.ok(dx > 0);
});
