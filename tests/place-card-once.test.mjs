import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('地方に入ったときの名前は placeCard ひとつだけ（まん中の region-card は出さない）', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!main.includes('regionCard'));
  assert.ok(!main.includes("'region-card'"));
  assert.ok(!html.includes('.region-card'));
  assert.ok(main.includes('const placeCard = '));
  assert.ok(main.includes('if (markVisited(record.flags, d.maps, field.state.mapId)) saver.schedule();'));
});
