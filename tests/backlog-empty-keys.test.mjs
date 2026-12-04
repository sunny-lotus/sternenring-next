// 会話の記録：空の時のキー案内は「L か Esc 閉じる」だけ（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('空の会話の記録のキー案内', async () => {
  const js = await readFile(new URL('../src/ui/backlog.js', import.meta.url), 'utf8');
  assert.ok(js.includes(`'<p class="bl-keys">キー：L か Esc 閉じる</p></div>'`));
  assert.ok(js.includes('(lines.length ? `<p class="bl-keys">キー：上下で読む'));
});
