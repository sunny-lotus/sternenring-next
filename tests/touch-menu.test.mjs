// 指で押す画面のメニュー（2026-12-01）：ページを縮めずにスクロールし、ボタンは高さ40px以上（667×375 で設定の切りかえが 17px に縮んでいた）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ui = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');

test('fitPage：指で押す画面では縮めず（zoom しない）スクロール。遊び方の本はページ送りのまま', () => {
  const i = ui.indexOf('function fitPage()'), body = ui.slice(i, ui.indexOf('\n  }', i));
  assert.match(body, /if \(p !== 'help' && window\.matchMedia && matchMedia\('\(pointer: coarse\)'\)\.matches\) \{ b\.classList\.add\('scroll'\); return; \}/);
  assert.ok(body.indexOf("pointer: coarse") < body.indexOf('b.style.zoom = z'), '縮める前に分ける');
});

test('指で押す画面のメニューのボタンは 40px 以上', () => {
  assert.match(html, /@media \(pointer:coarse\)\{body\.field-page #title \.btn\{min-height:40px\}\}/);
});
