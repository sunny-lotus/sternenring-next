// 手記の札の絵：縮めた *.thumb.webp を使い、そのファイルがある（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { smallThumb } from '../src/core/quests.js';

test('手記の札の絵は小さな絵で、どれもファイルがある', async () => {
  assert.equal(smallThumb('assets/books/cats/scene.webp'), 'assets/books/cats/scene.thumb.webp');
  const raw = JSON.parse(await readFile(new URL('../data/books.json', import.meta.url), 'utf8'));
  const books = Array.isArray(raw) ? raw : raw.books;
  const rawC = JSON.parse(await readFile(new URL('../data/mysteries.json', import.meta.url), 'utf8'));
  const cases = (Array.isArray(rawC) ? rawC : rawC.cases).filter((c) => !c.story);
  const want = [...books.map((b) => b.scene?.image), ...cases.map((c) => c.thumb || Object.values(c.images || {})[0])].filter(Boolean);
  assert.ok(want.length >= 5);
  for (const p of want) {
    const s = await stat(new URL('../' + smallThumb(p), import.meta.url));
    assert.ok(s.size < 20000, p + ' は小さい絵');
  }
});
