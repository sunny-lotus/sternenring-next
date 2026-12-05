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

