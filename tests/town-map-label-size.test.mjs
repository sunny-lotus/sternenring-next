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

test('地図の「店」の札と羽根ペンも大きく（スマホ横で字 6px・羽根 12px だった）', () => {
  assert.ok(src.includes('var QS = 34'));
  assert.ok(src.includes('height="28" rx="5" fill="#7a4a22"'));
  assert.ok(src.includes('font-size="19" font-weight="700" text-anchor="middle" fill="#fff6e0">店</text>'));
});
