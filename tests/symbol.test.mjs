// 作品のシンボル（2026-12-01 orders/AUTHOR-SYMBOL-COVER-20261201）：表紙の四芒星と輪の比率
import test from 'node:test';
import assert from 'node:assert/strict';
import { starPoints, symbolSvg } from '../src/ui/symbol.js';

test('星は4つの角、内側は外側の0.32倍（表紙と同じ）', () => {
  const p = starPoints(0, 0, 100).split(' ').map((s) => s.split(',').map(Number));
  assert.equal(p.length, 8);
  assert.deepEqual(p[0], [0, -100]);
  assert.ok(Math.abs(Math.hypot(...p[1]) - 32) < 0.01);
});

test('輪つき：二重の輪と、小さな星12と、中央の星', () => {
  const s = symbolSvg({ ring: true });
  assert.equal((s.match(/<circle/g) || []).length, 2);
  assert.equal((s.match(/<polygon/g) || []).length, 13);
  assert.equal((symbolSvg({ ring: false }).match(/<polygon/g) || []).length, 1);
});
