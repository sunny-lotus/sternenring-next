// 本棚：屋台の手伝いの説明を「記録なし」から「点数はつけない」へ（「まだ記録なし」と見分けにくい。2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('本棚：屋台の手伝いの説明', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("note: '物語と同じ6人のお客・点数はつけない'"));
  assert.ok(!main.includes('物語と同じ6人・記録なし'));
});
