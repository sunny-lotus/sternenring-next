// 星図と第1章（2026-12-05 サニー「第一章では、崩し攻撃とブレイクだけを扱う」「強いボスとかに出会うと、星図が出てきて…完成させると…崩す攻撃が通るようになる」「とりあえずつくって！」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const R = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function load() {
  const mem = {}, store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Boolean, Set, Map, Error, isFinite, parseFloat, parseInt, URLSearchParams, URL, RegExp, Promise, Symbol, WeakMap, setTimeout: () => 0, clearTimeout: () => 0 };
  ctx.window = ctx; ctx.self = ctx; ctx.localStorage = store; ctx.location = { search: '?field=1&members=NV' }; ctx.parent = ctx;
  ctx.document = { createElement: () => ({ style: {}, getContext: () => null, setAttribute() {}, appendChild() {} }), getElementById: () => null, querySelector: () => null, addEventListener() {}, body: { classList: { add() {}, remove() {}, contains: () => false } } };
  ctx.navigator = { userAgent: 'node' };
  vm.createContext(ctx);
  for (const f of ['data.js', 'icons.js', 'engine.js', 'loadout.js']) vm.runInContext(R('battle/js/' + f), ctx, { filename: f });
  ctx.SR.fieldCtx = Object.assign({}, ctx.SR.fieldCtx || {}, { members: ['N', 'V'] });
  return ctx.SR;
}

test('第1章の戦い（森の魔獣・子獣・男）はブーストを出さない', () => {
  const SR = load();
  for (const k of ['ch1normal', 'ch1swarm', 'ch1man']) {
    const B = new SR.Battle({ kit: 'custom', encounter: k, tune: 'tense', seed: 1 });
    assert.equal(B.boostCfg, null, k);
  }
  const B = new SR.Battle({ kit: 'custom', encounter: 'normal', tune: 'tense', seed: 1 });
  assert.ok(B.boostCfg, 'ふだんの戦いは今まで通り');
});

test('印は動きの種類で決まる：斬る（刀）・突く（ケインソード）・守る・調べる・乱す', () => {
  const SR = load();
  assert.equal(JSON.stringify(SR.seizuMarks({ id: 'N' }, SR.skills.basic, false)), JSON.stringify(['kiru']));
  assert.equal(JSON.stringify(SR.seizuMarks({ id: 'V' }, SR.skills.basic, false)), JSON.stringify(['tsuku']));
  assert.equal(JSON.stringify(SR.seizuMarks({ id: 'N' }, { kind: 'defend' }, false)), JSON.stringify(['mamoru']));
  assert.equal(JSON.stringify(SR.seizuMarks({ id: 'N' }, { kind: 'scan' }, false)), JSON.stringify(['shiraberu']));
  assert.ok(SR.seizuMarks({ id: 'N' }, { kind: 'attack', phen: '雷' }, true).includes('midasu'));
  assert.equal(JSON.stringify(SR.seizuMarks({ id: 'N' }, { kind: 'attack', item: true }, true)), JSON.stringify([]));
});

test('星図の強敵：ふだんは固く、星図がそろうと綻びて崩しが通る', () => {
  const SR = load();
  const B = new SR.Battle({ kit: 'custom', encounter: 'seizuBoss', tune: 'tense', seed: 3 });
  const Z = B.seizu, boss = B.enemies[0];
  assert.ok(Z.on && Z.chart && Z.chart.length >= 2);
  assert.equal(B.boostCfg, null);
  // 印を順に灯す（エンジンの判定と同じ seizuMarks で、そのお題に合う動きを選ぶ）
  const pick = { kiru: ['N', 'basic'], tsuku: ['V', 'basic'], mamoru: ['N', 'defend'], shiraberu: ['N', 'scan'] };
  let guard = 0;
  while (!Z.heat && guard++ < 200 && !B.outcome) {
    B.next(); if (B.outcome || B.skip) continue;
    if (B.curKind !== 'hero') { B.autoAct(); continue; }
    const want = Z.chart.find((k, i) => !Z.lit[i]);
    const p = pick[want], u = B.cur;
    const skill = p && p[0] === u.id ? p[1] : (want === 'mamoru' ? 'defend' : want === 'shiraberu' ? 'scan' : 'basic');
    B.act({ skill, target: skill === 'defend' ? null : boss.id });
  }
  assert.ok(Z.heat > 0, '星図が完成して綻びた');
  assert.equal(Z.heat <= Z.cfg.heat, true);
});

test('星図の段はブーストの宝石の場所。手記の戦いには ?seizu=1 の時だけ出る', () => {
  const ui = R('battle/js/ui.js'), html = R('battle/index.html'), main = R('src/main.js');
  assert.ok(ui.includes('if (B.seizu && B.seizu.on) return seizuRow();'));
  assert.ok(ui.includes('<b>綻び</b> あと'));
  assert.ok(html.includes('#battle.hd .bst.seizu .rs.lit .sz-st .on{opacity:1;'), '灯った星は美術室の金の星（2026-12-05）');
  assert.ok(main.includes("if (params.get('seizu') === '1' && !fights.includes('seizuBoss')) fights.push('seizuBoss');"));
  assert.ok(!ui.includes('ringRow') && !R('battle/js/engine.js').includes('opts.ring'), '星の環の試しは星図に置きかえた');
});

test('綻びのあいだ、ボスに金のひびと「綻び」の札（755）', () => {
  const ui = R('battle/js/ui.js'), html = R('battle/index.html');
  assert.equal(ui.split("if (szh) d.className += ' szheat';").length - 1, 2, '2つの描き方の両方');
  assert.equal(ui.split('<span class="badge b-sz">綻び</span>').length - 1, 2);
  assert.ok(html.includes('#battle.hd .hdu.szheat .spr::after{'));
  assert.ok(html.includes('@media (prefers-reduced-motion:reduce){#battle.hd .hdu.szheat .spr img'));
});
