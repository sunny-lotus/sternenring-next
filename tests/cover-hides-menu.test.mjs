import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('表紙のあいだは右上の「メニュー」を隠す', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('body.cover #status-toggle { visibility: hidden; }'));
});
