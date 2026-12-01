// 設定の「動き：少なく」（body.calm）は、OS の「視差効果を減らす」と同じに効く（2026-12-01：章の終わりの札・屋台の点の浮き上がりが OS の設定だけだった）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('章の終わりの札と屋台の点は、OS の設定と body.calm の両方で動きを止める', () => {
  assert.match(html, /@media \(prefers-reduced-motion: reduce\) \{ #chapend p \{/);
  assert.match(html, /body\.calm #chapend p \{ filter: none; transform: none;/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\) \{ #kushi \.kb-pop \{ animation: none; \} \}/);
  assert.match(html, /body\.calm #kushi \.kb-pop \{ animation: none; \}/);
});
