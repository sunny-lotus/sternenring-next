// 壁のつたの房（779-596）：どの地図の壁でも、房が壁からはみ出さず、絵の中の場所も正しい
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ivyPlaces } from '../src/render/rampart-art.js';

test('つたの房は、壁の中におさまる', () => {
  const maps = JSON.parse(readFileSync(new URL('../data/maps.all.json', import.meta.url), 'utf8')); let n = 0;
  for (const m of Object.values(maps)) for (const l of m.stage?.layers || []) for (const i of l.items) if (i.ivy) {
    const a = i.w / i.standH; assert.ok(m.stage.townArt.boards['wall-ivy'], m.id + '：つたの絵の名前がある');
    for (const c of i.ivy) assert.ok(c >= 0 && c <= i.w, m.id);
    for (const p of ivyPlaces(41 + Math.round(i.x * 7), i.ivy.map((c) => c / i.w), a, i.asset.endsWith('third-wall') ? 0.55 : 1)) { n++;
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= a + 1e-9 && p.y + p.h <= 1 + 1e-9, m.id);
      assert.ok(p.u0 >= 0 && p.v0 >= 0 && p.u1 <= 835 + 1e-6 && p.v1 <= 262 + 1e-6 && p.u1 > p.u0 && p.v1 > p.v0, m.id + JSON.stringify(p)); }
  }
  assert.ok(n > 20, '房がある（' + n + '）');
});
