// ステータスの「隊列を変える」を、ライオンの「おしえて」（字つき）とかさねない（2026-12-05 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('隊列を変えるボタンの右をあける', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('body.field-page #title .mhead .fm-go{margin-right:130px}'));
  assert.ok(!html.includes('body.field-page #title .mhead .fm-go{margin-right:62px}'));
  assert.ok(html.includes('@media (max-height:400px){body.field-page #title .mhead .fm-go{margin-right:54px}'));
});
