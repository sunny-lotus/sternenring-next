// 公開ページ用のまとめたマップ data/maps.all.json が、いまのマップと同じか（違えば node tools/build-maps-all.mjs で作り直す。2026-12-05）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('data/maps.all.json はいまのマップと同じ（違う時は node tools/build-maps-all.mjs）', async () => {
  const root = new URL('../', import.meta.url);
  const world = JSON.parse(await readFile(new URL('data/world.json', root), 'utf8'));
  const all = JSON.parse(await readFile(new URL('data/maps.all.json', root), 'utf8'));
  assert.deepEqual(Object.keys(all).sort(), [...world.maps].sort(), 'マップの数・名前がちがう → node tools/build-maps-all.mjs');
  for (const id of world.maps) assert.deepEqual(all[id], JSON.parse(await readFile(new URL(`data/maps/${id}.json`, root), 'utf8')), id + ' が古い → node tools/build-maps-all.mjs');
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.ok(html.includes("const all = fetch('data/maps.all.json'"), '公開ページでも、まとめた1つを読む');
});
