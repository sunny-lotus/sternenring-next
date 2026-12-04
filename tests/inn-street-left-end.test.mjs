// 銀鹿亭前の左の端は行き止まりに見せる（2026-12-05 サニー「この左側は何かありそうに見えるマップが続いてそう」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('銀鹿亭前：左の端に横向きの町の壁（絵も読む）、その列は通れない', () => {
  const m = JSON.parse(readFileSync(new URL('../data/maps/norn-inn-street.json', import.meta.url), 'utf8'));
  const walls = m.stage.layers.flatMap((l) => l.items || []).filter((i) => i.asset === 'placeholder:town-wall' && i.side && i.x === 1);
  assert.equal(walls.length, 1, '一枚の壁（切れ目に木がはさまらない。2026-12-05 サニー「木が・・・」）');
  assert.ok(walls[0].y <= 5 && walls[0].y + walls[0].h >= 17);
  assert.equal(m.stage.townArt.boards['town-wall'], 'town_wall.webp');
  for (const w of walls) for (let y = w.y; y < w.y + w.h; y++) assert.equal(m.collision[y][1], '#', 'y=' + y);
});
