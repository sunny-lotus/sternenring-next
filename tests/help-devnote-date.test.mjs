// 遊び方：手帳・本棚の行の「（2026-11-30 試作）」も作り手のメモ。町のメニューでは devnote で隠す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('遊び方：試作の日付は devnote', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  const help = html.slice(html.indexOf('id="pg-help"'), html.indexOf('<section id="battle"'));
  assert.equal((help.match(/<span class="devnote">（2026-11-30 試作）<\/span><\/li>/g) || []).length, 2);
  assert.doesNotMatch(help.replace(/<span class="devnote">[^<]*<\/span>/g, ''), /（20\d\d-\d\d-\d\d 試作）/);
  assert.ok(html.includes('body.field-page #pg-help .devnote{display:none}'));
});
