// 会話を閉じる（2026-11-30 直し）：closeMsg の最後で吹き出しを消して true を返す行が、注釈に飲まれていないこと
// （// のあとに続けて書いた命令は動かない。年配の男性の吹き出しが残り、スマホの「話す」で閉じると、また話しかけていた）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('closeMsg：最後に吹き出しを消して true を返す（注釈の外）', () => {
  const body = src.slice(src.indexOf('const closeMsg = () => {'), src.indexOf('};', src.indexOf('const closeMsg = () => {')));
  const live = body.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n'); // 行の注釈を外した、動く所だけ
  assert.match(live, /bubbleEl\.hidden = true;/);
  assert.match(live, /return true;\s*$/);
});
