// 第1章 v07 の町の星獣（CH1-03B。2026-12-06）：ナハトひとりで受け止め、星獣が落ち着いたら終わる物語の戦い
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
  ctx.SR.fieldCtx = Object.assign({}, ctx.SR.fieldCtx || {}, { members: ['N'] });
  return ctx.SR;
}

test('町の星獣：ナハトひとり。倒さず、ナハトが3回動いたあとに「落ち着いて」終わる。途中でヴォルトの救助の声', () => {
  const SR = load();
  for (const seed of [1, 2, 3, 4, 5]) {
    const B = new SR.Battle({ kit: 'custom', encounter: 'ch1beast', tune: 'tense', seed });
    const said = []; let guard = 0;
    while (!B.outcome && guard++ < 400) {
      const ev = B.next() || []; ev.forEach((e) => said.push(e.text || e.msg || ''));
      if (B.outcome) break; if (B.skip) continue;
      if (B.curKind !== 'hero') { (B.autoAct() || []).forEach((e) => said.push(e.text || e.msg || '')); continue; }
      const u = B.cur; if (!u) continue; const r = B.autoPick(u);
      (B.act({ skill: r.skill, target: r.target ? r.target.id : null, boost: 0 }) || []).forEach((e) => said.push(e.text || e.msg || ''));
    }
    assert.equal(B.outcome, 'calm', 'seed ' + seed);
    assert.equal(B.heroes.map((h) => h.id).join(), 'N', 'ナハトひとり');
    assert.ok(B.heroes[0].hp > 0 && B.enemies[0].hp > 0, '負けない・倒さない');
    assert.ok(said.some((t) => String(t).includes('今、持ち上げる')), 'ヴォルトの救助の声');
  }
});

test('町の星獣の戦いは、会話の最後の行から始まり、どう終わっても「星獣が去る」の会話へ続く', () => {
  const D = JSON.parse(R('data/dialogue.json')).lines, last = D['story.norn.5'].lines.at(-1);
  assert.deepEqual(last.fight, { id: 'norn-beast', battle: 'ch1beast', solo: true, always: true, after: 'story.norn.5b' });
  assert.ok(D['story.norn.5b'].lines.at(-1).set['story.norn.saved'] && D['story.norn.5b'].lines.at(-1).go === 'story.norn.6a');
});
