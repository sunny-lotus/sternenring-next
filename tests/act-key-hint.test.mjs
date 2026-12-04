// PC の「話す・調べる」ボタンに、押すキー（Enter）を小さく出す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('話す・調べるボタンに Enter', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /body:not\(\.touch-ui\) #act-btn::after \{ content: "Enter";/);
});
