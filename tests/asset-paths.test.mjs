// 絵・音のファイルの行き先（2026-12-01）：データ（data/*.json）とバトルの敵の絵が指すファイルが、みな本当にある（消したり名前を変えたりしたときに、絵の抜けた所・鳴らない音が出ないように）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const P = (p) => new URL(p, root);
const FILE = /^(assets|battle\/img|data)\/[^ ]+\.(png|webp|jpg|jpeg|mp3|ogg|wav|json|svg)$/;

/** data/ の下の JSON を全部 */
function jsonFiles(dir) {
  const out = [];
  for (const n of readdirSync(P(dir))) {
    const rel = dir + '/' + n;
    if (statSync(P(rel)).isDirectory()) out.push(...jsonFiles(rel)); else if (n.endsWith('.json')) out.push(rel);
  }
  return out;
}

test('データが指す絵・音・データのファイルは、みなある', () => {
  const missing = []; let count = 0;
  const walk = (o, src) => {
    if (Array.isArray(o)) { o.forEach((x) => walk(x, src)); return; }
    if (o && typeof o === 'object') { Object.values(o).forEach((x) => walk(x, src)); return; }
    if (typeof o === 'string' && FILE.test(o)) { count++; if (!existsSync(P(o))) missing.push(`${src} → ${o}`); }
  };
  for (const f of jsonFiles('data')) walk(JSON.parse(readFileSync(P(f), 'utf8')), f);
  assert.deepEqual(missing, []);
  assert.ok(count > 400, 'ちゃんと拾えている（' + count + '）');
});

test('バトルの敵の絵（img: の名前）は、みな battle/img/enemies にある', () => {
  const src = readFileSync(P('battle/js/data.js'), 'utf8');
  const ids = [...new Set([...src.matchAll(/img: *'([^']+)'/g)].map((m) => m[1]))];
  assert.ok(ids.length >= 10, '敵の絵の名前を拾えている（' + ids.length + '）');
  const have = new Set(readdirSync(P('battle/img/enemies')).map((n) => n.replace(/\.[a-z]+$/, '')));
  assert.deepEqual(ids.filter((id) => !have.has(id)), []);
});

test('バトルのページとプログラムに直接書いた絵・音のファイルも、みなある', () => {
  const text = readFileSync(P('battle/index.html'), 'utf8') + readdirSync(P('battle/js')).filter((n) => n.endsWith('.js')).map((n) => readFileSync(P(join('battle/js', n)), 'utf8')).join('\n');
  const paths = [...new Set([...text.matchAll(/['"]((?:img|\.\.\/assets)\/[^'"]+\.(?:png|webp|jpg|mp3|ogg|wav))['"]/g)].map((m) => m[1]))];
  assert.deepEqual(paths.filter((p) => !existsSync(P('battle/' + p))), []);
});

test('公開ページ（github.io）では、まとめたマップ（maps.all.json、手もとのサーバーだけにある）をたのまない', () => {
  const html = readFileSync(P('index.html'), 'utf8');
  assert.match(html, /const all = \/\\.github\\.io\$\/\.test\(location\.hostname\) \? Promise\.resolve\(null\) : fetch\('data\/maps\.all\.json'/);
});
