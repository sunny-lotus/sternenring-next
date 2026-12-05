import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('屋台のお客さんの番号は吹き出しの内側（ふちに重ならない）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#yatai [data-seat]::after { top: 11px; right: 14px; }'));
});
