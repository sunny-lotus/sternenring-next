// 星の環（2026-12-05 サニー「ブーストの代わりに何かないかな」→「3 星の環」。キュー 752、?ring=1 の時だけの試し）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const R = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const data = R('battle/js/data.js'), engine = R('battle/js/engine.js'), ui = R('battle/js/ui.js'), html = R('battle/index.html'), main = R('src/main.js');

test('星は3つ：攻め・守り・読み。技の種類で決まる（道具と待機は灯らない）', () => {
  const SR = {};
  new Function('SR', data.slice(data.indexOf('SR.RING =')))(SR);
  assert.deepEqual(SR.RING.kinds, ['seme', 'mamori', 'yomi']);
  assert.equal(SR.ringKind({ kind: 'attack' }), 'seme');
  assert.equal(SR.ringKind({ kind: 'defend' }), 'mamori');
  assert.equal(SR.ringKind({ kind: 'heal' }), 'mamori');
  assert.equal(SR.ringKind({ kind: 'scan' }), 'yomi');
  assert.equal(SR.ringKind({ kind: 'attack', item: true }), '');
  assert.equal(SR.ringKind({ id: 'wait', kind: 'attack' }), '');
});

test('?ring=1 の時だけ：ブーストを消し、そろったら次の技が星の技。ふだんの戦いは変えない', () => {
  assert.ok(engine.includes('if (opts.ring) tune = Object.assign({}, tune, { boost: null });'));
  assert.ok(engine.includes("this.ring = { on: !!opts.ring, lit: {}, ready: false };"));
  assert.ok(ui.includes("ring: FP.get('ring') === '1'"));
  assert.ok(main.includes("params.get('ring') === '1' ? '&ring=1' : ''"));
});

test('ブーストの宝石の場所に星の環の段（3つの星・灯ると金・そろうと「星の技」）', () => {
  assert.ok(ui.includes('if (B.ring && B.ring.on) return ringRow();'));
  assert.ok(ui.includes("'<div class=\"bst ring' + (R.ready ? ' ready' : '')"));
  assert.ok(html.includes('#battle.hd .bst.ring .rs.lit svg{fill:#ffd27a'));
});
