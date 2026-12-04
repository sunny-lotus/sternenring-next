// マップ全部を一つにまとめたファイル data/maps.all.json を作る（2026-12-05 サニー「読み込みが長い」）。
// 公開ページ（GitHub Pages）は、まとめたファイルが無いと、起動のときにマップを156回に分けて取りに行っていた（スマホで長く待つ原因）。
// 手もとのサーバー（tools/serve.cjs）は同じ物をその場で作って返すので、このファイルは公開ページのため。マップを変えたら作り直す（テスト maps-all-built が知らせる）。
// 使い方：node tools/build-maps-all.mjs
import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const world = JSON.parse(await readFile(new URL('data/world.json', root), 'utf8'));
const out = {};
for (const id of world.maps) out[id] = JSON.parse(await readFile(new URL(`data/maps/${id}.json`, root), 'utf8'));
await writeFile(new URL('data/maps.all.json', root), JSON.stringify(out));
console.log(`data/maps.all.json：${world.maps.length} 枚`);
