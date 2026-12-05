import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('紙の頁（手帳・本棚・会話の記録・推理の本）のスクロールバーは細い茶色', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const line = html.split('\n').find((l) => l.includes('scrollbar-width: thin'));
  assert.ok(line, 'scrollbar の決まりがある');
  for (const sel of ['#notebook .nb-page', '#shelf .sh-page', '#backlog .bl-page', '#bookpz .bp-page']) assert.ok(line.includes(sel), sel);
  assert.ok(line.includes('scrollbar-color: rgba(110,74,36,.5) transparent'));
});
