// 店の「作る」：紙の上で、足りる材料は緑のインク・足りない材料は点線のわく（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('足りる・足りない材料の見分け（紙の上）', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /body\.field-page \.itcard \.itrc span\.ok\{[^}]*color:#2f5f24\}/);
  assert.match(html, /body\.field-page \.itcard \.itrc span\.no\{border-style:dashed\}/);
});
