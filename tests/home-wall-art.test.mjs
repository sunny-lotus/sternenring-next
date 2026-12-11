import test from 'node:test'; import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { HOME_ART_SIZE } from '../src/render/wall-art.js';
// 壁の飾りが、奥の壁・天井の中におさまり、額には中の絵があるか（2026-12-11 779-573）
test('家の壁の飾りは、奥の壁におさまり、額には絵が入っている', () => {
  const dir = new URL('../data/maps/', import.meta.url), bad = []; let n = 0;
  for (const f of readdirSync(dir).filter((q) => q.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(new URL(f, dir), 'utf8')), st = m.stage, HT = st?.ceiling ?? 5.5;
    for (const q of st?.wallArt ?? []) { const s = HOME_ART_SIZE[q.kind]; if (!s) continue; n++;
      if (q.x - s[0] / 2 < 0 || q.x + s[0] / 2 > m.width || q.y + s[1] / 2 > HT || q.y - s[1] / 2 < 2.4) bad.push(m.id + '：はみ出す');
      if (q.kind === 'paint' && !st.textures?.wallView) bad.push(m.id + '：額の絵がない'); }
  }
  assert.ok(n >= 12); assert.deepEqual(bad, []);
});
