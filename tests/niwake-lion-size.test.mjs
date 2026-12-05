import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('荷分けの練習のライオンは、狭い画面でも 40px（台とのあいだもあける）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const line = html.split('\n').find((l) => l.includes('@media (max-height: 420px) { #niwake .nw-card'));
  assert.ok(line);
  assert.ok(line.includes('#niwake .nw-lion { width: 40px; height: 40px; }'));
  assert.ok(!line.includes('#niwake .nw-lion { width: 32px'));
  assert.ok(line.includes('#niwake .nw-lane + .nw-say { margin-top: 9px; }'));
});

test('荷分けの台の下の余白は 12px（「重 ×2」の札がはみ出さない）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('height: 104px; margin: 8px 0; padding: 6px 10px 12px;'));
});

test('串焼きの表紙のライオンも、狭い画面で 40px', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#kushi .kb-brief .kb-lion img { width: 40px; height: 40px; }'));
  assert.ok(!html.includes('#kushi .kb-brief .kb-lion img { width: 30px'));
});

test('串焼き：練習のライオン 40px、丸い「たれ」「塩」のキーの字はボタンの上のまん中', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#kushi .kb-lionface { width: 40px; height: 40px; flex: none; }'));
  assert.ok(html.includes('#kushi [data-flav] .kb-key { right: 50%; top: 4px; transform: translateX(50%); }'));
});
