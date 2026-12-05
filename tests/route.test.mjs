// 物語の目当てが別のマップにある時の「次の出入口」（2026-12-05）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextExit, exitTile, edgePoint } from '../src/core/route.js';

const maps = JSON.parse(readFileSync(new URL('../data/maps.all.json', import.meta.url), 'utf8'));

test('銀鹿亭前から西の通りへは、北の路地から出る。目当てが今のマップなら無し', () => {
  assert.equal(nextExit(maps, 'norn-inn-street', new Set(['norn-west-street']))?.id, 'north');
  assert.equal(nextExit(maps, 'norn-inn-street', new Set(['norn-inn-street'])), null);
  assert.equal(nextExit(maps, 'norn-inn-street', new Set()), null);
  const c = maps['norn-inn-street'].collision, E = (id) => maps['norn-inn-street'].exits.find((e) => e.id === id);
  assert.deepEqual(exitTile(E('north'), c), { x: 14, y: 5 }, '北の路地は、通りへ開いた口（路地の奥は建物にかくれる）');
  assert.deepEqual(exitTile(E('inn-door'), c), { x: 20, y: 5 }, '扉は、扉の前');
  assert.deepEqual(exitTile(E('east-street'), c), { x: 42, y: 7 }, '幅のある出入口は、まん中の一マス内側');
});

test('遠いマップでも、最初の一歩の出入口を返す。幅のある出入口はまん中のマス', () => {
  const ex = nextExit(maps, 'silver-deer-1f', new Set(['norn-west-street']));
  assert.ok(ex && ex.to?.map === 'norn-inn-street', '宿の中からは、まず通りへ');
  assert.deepEqual(exitTile({ id: 'e', x: 43, y: 6, span: 3, dir: 'right' }), { x: 42, y: 7 }, '一マス内側');
  assert.deepEqual(exitTile({ id: 'n', x: 14, y: 0, dir: 'up' }), { x: 14, y: 1 });
});

test('目当てが画面の外：縁の矢印（2026-12-05）', () => {
  assert.equal(edgePoint(400, 300, 800, 600, 40), null, '画面の中なら出さない');
  const l = edgePoint(-200, 300, 800, 600, 40); assert.deepEqual([Math.round(l.x), Math.round(l.y), Math.round(l.deg)], [40, 300, 180], '左の外→左の縁、左向き');
  const r = edgePoint(1600, 900, 800, 600, 40); assert.equal(Math.round(r.x), 760); assert.ok(r.y > 300 && r.y < 560 && r.deg > 0 && r.deg < 90, '右下の外→右の縁、右下向き');
  const d = edgePoint(400, 2000, 800, 600, 40); assert.deepEqual([Math.round(d.x), Math.round(d.y), Math.round(d.deg)], [400, 560, 90]);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes('placeRouteEdge(fv);') && main.includes("!!field.state.message || intro.blocking") && main.includes("getElementById('battle-overlay')"), '会話・表紙・メニューの間は出さない');
  assert.ok(html.includes('<div id="route-edge" aria-hidden="true">') && html.includes('#route-edge.on { opacity: 1; }'));
});

test('OS の「動きを減らす」で止める動きは、設定「メニューの動き：少なく」（body.calm）でもみな止める（2026-12-05）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sels = [...h.matchAll(/@media \(prefers-reduced-motion: reduce\) \{ ([^{]+?) \{/g)].map((m) => m[1].split(',')[0].trim());
  assert.ok(sels.length >= 20);
  const byJs = new Set(['#battle-overlay .bcover']); /* メニューの紙めくりは main.js の calmMenu() で、少なくの時は最初から出さない */
  for (const s of sels.filter((x) => !byJs.has(x))) assert.ok(h.includes('body.calm ' + s) || h.includes('body.calm' + s.replace(/^body/, '')), s + ' の calm 版が無い');
});

test('はしの矢印は、上は地名・手帳、下は「調べる」に重ならない（2026-12-05）', () => {
  const M = { t: 112, r: 40, b: 84, l: 40, see: 40 };
  const up = edgePoint(400, -500, 800, 600, M);
  assert.ok(up && Math.abs(up.y - 112) < 0.01 && up.deg < 0, '上に外れたら y=112');
  const dn = edgePoint(400, 1500, 800, 600, M);
  assert.ok(dn && Math.abs(dn.y - (600 - 84)) < 0.01, '下に外れたら y=516');
  const lf = edgePoint(-300, 300, 800, 600, M);
  assert.ok(lf && Math.abs(lf.x - 40) < 0.01);
  assert.equal(edgePoint(400, 80, 800, 600, { ...M, see: 40 }), null, '上の方でも画面に見えていれば矢印は出さない');
  assert.deepEqual(edgePoint(-300, 300, 800, 600, 40), edgePoint(-300, 300, 800, 600, { t: 40, r: 40, b: 40, l: 40 }), '数でも同じ');
});
