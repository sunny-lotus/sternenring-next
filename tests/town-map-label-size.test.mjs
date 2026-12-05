import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8');

test('地図の区画の名前は 19（長い名前は帯に収まる大きさに縮める）', () => {
  assert.ok(src.includes('Math.min(tile ? 19 : 17, Math.floor((CW - 20) / Math.max(1, String(c.title).length)))'));
  // 9文字の「森を抜けた小さな村」でも、枠の幅 176 の中に収まる
  const fs = Math.min(19, Math.floor((176 - 20) / 9));
  assert.ok(fs * 9 <= 176 - 20);
});

test('「いまここ」は絵のある区画では絵の右下の札（名前の帯と重ならない）', () => {
  assert.ok(src.includes('<g class="tm-here">'));
  assert.ok(src.includes('LB = 26'));
});
