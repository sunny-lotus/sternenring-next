import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// 部屋に置いた家具の絵が、その部屋の textures に登録されているか。
// 登録がないと、画面では家の形の仮の絵になる（2026-12-11 薬草の仕分け場の木箱で起きた）
test('部屋の家具は、どれも絵が登録されている', () => {
  const dir = new URL('../data/maps/', import.meta.url);
  const missing = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    const map = JSON.parse(readFileSync(new URL(f, dir), 'utf8')), tex = map.stage?.textures;
    if (!tex) continue;
    for (const layer of map.stage.layers) for (const it of layer.items) {
      const name = it.asset.split('placeholder:furn-')[1];
      if (name && !tex[name]) missing.push(`${map.id}: ${name}`);
    }
  }
  assert.deepEqual(missing, []);
});
