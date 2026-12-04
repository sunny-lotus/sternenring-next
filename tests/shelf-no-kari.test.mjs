// 本棚・本の謎：心得の名前の「（仮）」と「試作」の断り書きを画面に出さない（データは残す。2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('心得の名前から（仮）を外して出す', async () => {
  const shelf = await readFile(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
  const bp = await readFile(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(shelf.includes("esc(String(b.skill.name).replace(/（仮）$/, ''))"));
  assert.ok(bp.includes("esc(String(cur.skill.name).replace(/（仮）$/, ''))"));
  assert.ok(!shelf.includes('この試作の本の中だけ'));
  assert.ok(!bp.includes('この本の中だけの試作'));
});
