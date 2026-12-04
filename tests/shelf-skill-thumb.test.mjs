// 本棚：覚えた心得の横に、その心得を覚えた本の場面の絵（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('心得に本の絵', async () => {
  const js = await readFile(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(js.includes('<img class="sh-skthumb" src="${esc(b.scene.image)}" alt="" loading="lazy">'));
  assert.match(html, /#shelf \.sh-skills \.sh-skthumb \{ grid-row: span 2; width: 46px;/);
  assert.ok(!html.includes('#shelf .sh-skills li { padding: 4px 6px; border-bottom: 1px dashed rgba(120,90,50,.3); display: flex;'));
});
