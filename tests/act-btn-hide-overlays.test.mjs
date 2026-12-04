// 調べるボタン：手帳・本棚などを開いている間は隠す（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('重なる画面の間は調べるボタンを隠す', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['notebook', 'shelf', 'backlog', 'bookpz']) assert.ok(html.includes(`body:has(#${id}:not([hidden])) #act-btn`), id);
});
