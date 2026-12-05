// 本棚の1：返し忘れた灯りを外し、第1章の推理「エルゼはどこへ」を何度でも（2026-12-05 サニー「１はなしで、１を今回の第１章の謎解きにして何度もできるように」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { questList } from '../src/core/quests.js';

const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const shelf = readFileSync(new URL('../src/ui/shelf.js', import.meta.url), 'utf8');

test('返し忘れた灯りは本棚・手記に出さない（データは残す）', () => {
  const lantern = J('data/mysteries.json').cases.find((c) => c.id === 'lantern');
  assert.equal(lantern.shelf, false);
  assert.ok(shelf.includes("allCases.filter((c) => c.shelf !== false)"));
  const subs = questList({}, J('data/quests.json'), J('data/mysteries.json').cases, []).filter((q) => q.kind !== 'main');
  assert.ok(!subs.some((q) => String(q.title).includes('返し忘れた灯り')));
});
