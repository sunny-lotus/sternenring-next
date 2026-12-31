import test from 'node:test';
import assert from 'node:assert/strict';
import { falters, nodDelay, nodder, nodAt, droopAt, autoWait, autoOk } from '../src/core/talk-gesture.js';

test('「……」で始まる言葉だけ、うつむく', () => {
  assert.equal(falters('……そうか。'), true); assert.equal(falters('「……いや」'), true); assert.equal(falters('そうか……。'), false); assert.equal(falters(''), false);
});
test('聞き手は、長めの言い切りにだけうなずく', () => {
  assert.ok(nodDelay('この町の灯りは、夜のあいだずっとついている。') > 0.7);
  for (const t of ['うん。', 'きみは、どこから来たんだい、旅の人？', '……あの森には、近づかないほうがいい。', 'あの森のことなんだけれど……']) assert.equal(nodDelay(t), -1, t);
});
test('うなずくのは、話していない人が1人ずつ', () => {
  assert.equal(nodder(['nacht', 'volt', 'npc'], 'npc', 0), 'nacht'); assert.equal(nodder(['nacht', 'volt', 'npc'], 'npc', 1), 'volt'); assert.equal(nodder(['npc'], 'npc', 3), '');
});
test('しぐさは、終わると元の姿勢にもどる', () => {
  for (const f of [nodAt, droopAt]) { assert.equal(f(-1), 0); assert.equal(f(9), 0); let m = 0; for (let u = 0; u < 3; u += 0.02) { const k = f(u); assert.ok(k >= 0 && k <= 1); m = Math.max(m, k); } assert.ok(m > 0.9); }
});
test('自動送り：長い文ほど待ち、えらぶ行と最後の行では止まる', () => {
  assert.ok(autoWait('長い文'.repeat(8)) > autoWait('はい。')); assert.ok(autoWait('') >= 1500); assert.ok(autoWait('……はい。') > autoWait('そうだね。') + 500);
  assert.equal(autoOk({ text: 'a' }, false), true); assert.equal(autoOk({ text: 'a' }, true), false); assert.equal(autoOk({ text: 'a', go: 'b' }, true), true);
  for (const k of ['mini', 'choose', 'fight', 'then']) assert.equal(autoOk({ text: 'a', go: 'b', [k]: 'x' }, false), false, k);
});
