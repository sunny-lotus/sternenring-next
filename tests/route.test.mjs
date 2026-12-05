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

test('しるし：物語のしるしが今のマップに無ければ、目当てへ向かう出入口に金の羽根ペン', () => {
  const f = readFileSync(new URL('../src/core/field.js', import.meta.url), 'utf8');
  assert.ok(f.includes("out.push({ id: 'route:' + ex.id, x: t.x, y: t.y, npc: false, main: true })"));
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

test('しるしのマスか1マス奥に主人公・仲間が立つと、羽根ペンを頭の上へ上げる（顔に重ならない。2026-12-05）', () => {
  const s = readFileSync(new URL('../src/render/three-stage.js', import.meta.url), 'utf8');
  assert.ok(s.includes("view.actors || []);") && s.includes('a.y - o.y > -1.3 && a.y - o.y < .8') && s.includes('o.baseY + o.lift +'));
  assert.ok(s.includes('!o.npc && actors.some'), '町の人の頭の上のしるしは前から頭の上なので動かさない');
});

test('手帳の調べた物の絵：低い画面では幅も画面の高さに合わせる（800×600 でスクロールバーが出ていた。2026-12-05）', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#notebook .nb-img { display: block; margin: 4px auto 6px; max-width: min(100%, 260px, 36vh);'));
});

test('手記の「地図で見る」：押した時も真ん中合わせ（translateY(-50%)）を保つ。前は共通の :active が上書きして下へすべり、押せなかった（2026-12-05）', () => {
  const h = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('#questBox .qe.main>.qmap{position:absolute;right:12px;top:50%;transform:translateY(-50%);margin:0}body.field-page #questBox .qe.main>.qmap:active{transform:translateY(-50%) translateY(1px) scale(.97)}'));
});

test('地図の拡大図を開いている間、下の説明の一行を隠す（上半分だけはみ出していた。2026-12-05）', () => {
  const h = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('#mapBox:has(> .tm-big) .tm-note{visibility:hidden}'));
});

test('設定「メニューの動き：少なく」（body.calm）でも、一大事の画面の揺れと縁の矢印の行き来を止める（2026-12-05）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('body.calm.fx-quake #paper, body.calm.fx-quake #novel, body.calm.fx-dread #paper, body.calm.fx-dread #novel { animation: none; }'));
  assert.ok(h.includes('body.calm #route-edge i::after { animation: none; }'));
  assert.ok(h.includes('body.fx-dread::after { animation: sr-dread'), '縁の暗い赤（動きではない）は残す');
});

test('OS の「動きを減らす」で止める動きは、設定「メニューの動き：少なく」（body.calm）でもみな止める（2026-12-05）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sels = [...h.matchAll(/@media \(prefers-reduced-motion: reduce\) \{ ([^{]+?) \{/g)].map((m) => m[1].split(',')[0].trim());
  assert.ok(sels.length >= 20);
  const byJs = new Set(['#battle-overlay .bcover']); /* メニューの紙めくりは main.js の calmMenu() で、少なくの時は最初から出さない */
  for (const s of sels.filter((x) => !byJs.has(x))) assert.ok(h.includes('body.calm ' + s) || h.includes('body.calm' + s.replace(/^body/, '')), s + ' の calm 版が無い');
});

test('メニュー（battle/）：ページの見出しの動きも、設定「メニューの動き：少なく」（calm-motion）で止める。戦いの演出（#fxLayer）は戦闘の相談で決めるので変えない（2026-12-05）', () => {
  const h = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('body.field-page.calm-motion #title .mpage.pg-headin .mhead h2,body.field-page.calm-motion #title .mpage.pg-headin .mbody::after{animation:none}'));
  assert.ok(!h.includes('body.calm-motion #fxLayer'));
});

test('屋台の手伝い：低い画面（スマホ横）でもお客さんの顔を 60px に（46px だと顔が小さかった。2026-12-05）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('@media (max-height: 420px) { #yatai .yt-page { padding: 6px 10px; gap: 4px; } #yatai .yt-face { width: 60px; height: 60px; }'));
});

test('手記の「ほか○つ済み」は、指で押す画面で押せる所を広く（2026-12-05）', () => {
  const b = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(b.includes('@media (pointer:coarse){#questBox .qd li.qmore summary{padding:12px 16px 12px 0;margin:-12px 0}}'));
});

test('地図の「となりの地域へ」は字を大きく、押せる所を広く（2026-12-05）', () => {
  const b = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');
  const u = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(b.includes('#mapBox .tm-gate,#mapBox .tm-gate-hit{cursor:pointer}#mapBox .tm-gate-hit:hover+.tm-gate{fill:#c26a12}'));
  assert.ok(u.includes(`'" font-size="' + (g.region ? GF : 20) + '" fill="'`));
  assert.ok(u.includes(`'<rect class="tm-gate-hit"`) && u.includes(`data-greg="' + g.region + '" aria-hidden="true"/>'`), '見えない四角も押すと地域の地図へ（タブ順には入れない）');
});

test('地図の行けない門の行き先も読める大きさに、「・」で2行に（2026-12-05）', () => {
  const u = readFileSync(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(u.includes(`'" font-size="' + (g.region ? GF : 20) + '" fill="'`));
  assert.ok(u.includes(`(g.region ? esc(g.regionName || g.title) + 'へ' : gateLines(g.title, ex + d[0] * 4))`));
});

test('手帳・本棚・会話の記録の文は文節で折り返す（2026-12-05）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('#notebook .nb-page, #shelf .sh-page, #backlog .bl-list, #bookpz, #chapend, #defeat, #kushi, #niwake, #yatai { word-break: auto-phrase; text-wrap: pretty; }'));
  assert.match(h, /<html lang="ja"/);
});

test('メニューの手記・地図・ステータスの文も文節で折り返す（2026-12-05）', () => {
  const b = readFileSync(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(b.includes('body.field-page #questBox,body.field-page #mapBox,body.field-page #statusBox{word-break:auto-phrase;text-wrap:pretty}'));
});

test('推理の本の名札：「済」はいつも下の行に（そろえる。2026-12-05）', () => {
  const b = readFileSync(new URL('../src/ui/book-puzzle.js', import.meta.url), 'utf8');
  assert.ok(b.includes("if (fit(ls) < fs * 0.85 || /・(済|見つけた)$/.test(t)) ls = splitTag(t);"));
});

test('屋台の「渡した数」の串の絵は、串に見える大きさ（2026-12-05）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(h.includes('#yatai .yt-pips i { width: 13px; height: 28px;'));
});

test('画面のはしの矢印に、メインの羽根ペンを添える（2026-12-05）', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(h.includes('<div id="route-edge" aria-hidden="true"><i></i><b></b></div>'));
  assert.ok(h.includes('background: url(assets/ui/menu/quest_quill_main.webp)'));
  assert.ok(m.includes("routeEl.style.setProperty('--qx', Math.round(-Math.cos(r) * 40) + 'px')"));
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

test('右はしの矢印は、右下の丸いボタンの上に置く（2026-12-05）', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(m.includes("if (tops.length) e.y = Math.min(e.y, Math.min(...tops) - 30);"));
});
