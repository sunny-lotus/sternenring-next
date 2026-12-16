// 串焼き屋の屋台：矢印とパッドだけで、全部の札へ行ける（779-798。前は数字キーしか効かず、パッドでは物語が止まった）
import test from 'node:test';
import assert from 'node:assert/strict';
import { nearest } from '../src/ui/keynav.js';

/* 800×600 の画面で測った並び：左に客3人、右に焼き台2つ、手元の串2本、タレ・塩・戻す */
const R = { seat0: [40, 140, 344, 90], seat1: [40, 240, 344, 90], seat2: [40, 340, 344, 90], pork: [440, 130, 140, 60], chicken: [600, 130, 140, 60], sk0: [440, 265, 60, 76], sk1: [506, 265, 60, 76], sauce: [440, 390, 110, 80], salt: [560, 390, 110, 80], back: [688, 415, 70, 34] };
const names = Object.keys(R), rs = Object.values(R).map(([x, y, w, h]) => ({ x, y, w, h }));
const go = (from, k) => names[nearest(rs, names.indexOf(from), 'Arrow' + k)];

test('どの札からでも、矢印だけで全部の札へ行ける', () => {
  for (const s of names) {
    const seen = new Set([s]), q = [s];
    while (q.length) { const a = q.pop(); for (const k of ['Up', 'Down', 'Left', 'Right']) { const b = go(a, k); if (b && !seen.has(b)) { seen.add(b); q.push(b); } } }
    assert.deepEqual([...seen].sort(), [...names].sort(), s + ' から');
  }
});

test('見たままの向きへ動く', () => {
  assert.equal(go('pork', 'Right'), 'chicken');
  assert.equal(go('sauce', 'Right'), 'salt');
  assert.equal(go('salt', 'Right'), 'back');
  assert.equal(go('seat0', 'Down'), 'seat1');
  assert.equal(go('sk0', 'Down'), 'sauce');
  assert.match(go('pork', 'Left'), /^seat/);
});
