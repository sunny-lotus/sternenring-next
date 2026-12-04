// 技の書（刀剣術など）：フィールドでは、まだ覚えていない札に「イベントで覚える」をくり返さない（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('まだ覚えていない札の字をくり返さない', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("(start ? '<span class=\"st\">最初から</span>' : !TRY && FIELD && !got ? ''"));
  assert.ok(ui.includes('サブクエスト・イベントで増える。札を押す'));
});

test('パッシブ：フィールドでは、まだ覚えていない札に「イベントで覚える」を出さない（右の説明には残す）', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("(TRY || start || got || FIELD ? ''"));
  assert.ok(ui.includes("if (passive && lock) desc = '<b style=\"color:#ffb38a\">サブクエスト・イベントで覚える</b>"));
});

test('右の欄：まだ覚えていない札を選んだ時だけ、覚え方を一行', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('function bkLockNote(s, who)'));
  assert.ok(ui.includes('SR.skillCard(pickU, id) + bkLockNote(pickU, id)'));
  assert.ok(ui.includes('SR.skillCard(pickP, id) + bkLockNote(pickP, id)'));
  assert.ok(ui.includes("+ bkLockNote(psid, el.getAttribute('data-tipwho'));"));
  assert.match(html, /body\.field-page #title \.bk-side \.sbody>\.small\.bk-evnote\{/);
});
