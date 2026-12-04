// 持ち物のあき枠（2026-12-04 自動改善）：フィールドの持ち物ページで、まだ持っていない種類の数だけ点線の枠を置く。店（sell）では出さない
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('持ち物：あき枠は FIELD・店でない・1つ以上持っている時だけ、種類の数まで', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /if \(FIELD && !sell && ids\.length\) for \(var es = ids\.length; es < Object\.keys\(SR\.ITEMS\)\.length; es\+\+\) h \+= '<div class="itcard itslot" aria-hidden="true"><\/div>'/);
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(html, /body\.field-page \.itcard\.itslot\{[^}]*dashed/);
  assert.match(html, /js\/ui\.js\?v=p\d+/);
});
