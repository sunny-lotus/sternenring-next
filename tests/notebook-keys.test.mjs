// 推理の手帳：キーの案内は、いま押せるボタンだけ（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('手帳のキー案内', async () => {
  const js = await readFile(new URL('../src/ui/notebook.js', import.meta.url), 'utf8');
  assert.ok(js.includes("キー：矢印で選んで Enter${(cur.answerWhenReady ? !rest : s.found.length) ? '・A 答える' : ''}${cur.hints?.length ? '・H ヒント' : ''}・N か Esc 閉じる"));
  assert.ok(!js.includes('Enter・A 答える・H ヒント'));
});
