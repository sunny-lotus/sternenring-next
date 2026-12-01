// 重ねて開く紙（手帳・本棚・会話の記録・本の謎）は、余白をふくめて画面に収める（2026-12-01：667×375 で手帳の紙が余白 30px ぶん画面からはみ出していた）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('max-height: 100% の紙は、みな box-sizing: border-box（余白を高さに入れる）', () => {
  const rules = html.match(/#[a-z-]+ [^{]*\{[^}]*max-height: *100%[^}]*\}/g) || [];
  assert.ok(rules.length >= 4, '紙の決まりを拾えている（' + rules.length + '）');
  for (const r of rules) assert.match(r, /box-sizing: border-box/, r.slice(0, 60));
});

test('指で押す画面では、手帳のボタンも高さ44px', () => {
  assert.match(html, /body\.touch-ui #notebook button \{ min-height: 44px; \}/);
});

test('指で押す画面では、屋台の肉・やめる、手帳のボタン（右上の外）も44px', () => {
  assert.match(html, /body\.touch-ui #kushi \.kb-meats button, body\.touch-ui #kushi \.kb-quit \{ min-height: 44px; \}/);
  assert.match(html, /body\.touch-ui #nb-btn \{ min-height: 44px; \}/);
});

test('指で押す画面では、本棚と会話の記録の「閉じる」も44px', () => {
  assert.match(html, /body\.touch-ui #backlog \.bl-head button, body\.touch-ui #shelf \.sh-head button \{ min-height: 44px; min-width: 72px; \}/);
});

test('指で押す画面では、本の謎のヒント・閉じるも44px', () => {
  assert.match(html, /body\.touch-ui #bookpz button \{ min-height: 44px; \}/);
});

test('会話の窓（#msg）は余白をふくめて画面の幅に収まる（box-sizing: border-box）', () => {
  assert.match(html, /#msg \{ position: fixed; left: 50%;[^}]*width: min\(720px, calc\(100% - 32px\)\); box-sizing: border-box;/);
});
