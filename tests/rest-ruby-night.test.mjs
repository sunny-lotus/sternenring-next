// ひと休み・ふりがな・夜の居場所（2026-12-31 改善案C1・C2・C7）
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { restDue } from '../src/core/rest-mark.js'; import { addRuby } from '../src/ui/ruby.js'; import { createRecord } from '../src/core/record.js';
const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
test('ひと休みは、その段が済んだ時に一度だけ', () => {
  const seen = new Set(), f = {}; assert.equal(restDue(seen, f), null);
  f['story.norn.chase'] = true; assert.equal(restDue(seen, f), 'story.norn.chase'); assert.equal(restDue(seen, f), null);
});
test('ふりがなは、行の中ではじめての言葉だけ。タグの中は変えない', () => {
  assert.equal(addRuby('井戸と井戸'), '<ruby>井戸<rt>いど</rt></ruby>と井戸');
  assert.equal(addRuby('<em title="井戸">道</em>'), '<em title="井戸">道</em>');
});
test('銀鹿亭前の6人は、昼は通り、第1章の後の夜は家や宿。どちらか一方だけにいる', () => {
  const world = J('data/maps.all.json'), maps = world, collision = J('data/collision.json');
  const ids = ['child', 'waiter', 'woman', 'elder', 'merchant', 'traveler'].map((k) => 'life-st-' + k), dlg = JSON.stringify(J('data/dialogue.json'));
  const at = (time, after) => ids.map((id) => Object.values(maps).flatMap((m) => (m.npcs || []).filter((n) => n.id === id && !n.scene).filter((n) => { const ok = (c) => (!c.time || c.time === time) && Object.entries(c.flags || {}).every(([k, v]) => (k === 'scene.day01' && after) === v); return !(n.hideWhen && ok(n.hideWhen)) && (!n.showWhen || ok(n.showWhen)); }).map(() => m.id)));
  for (const [t, a] of [['day', true], ['day', false], ['night', false]]) assert.deepEqual(at(t, a), ids.map(() => ['norn-inn-street']), t + a);
  assert.ok(at('night', true).every((x) => x.length === 1 && x[0] !== 'norn-inn-street'));
  for (const id of ids) assert.ok(dlg.includes(`"${id.replace('life-', 'life.')}.home"`));
});
