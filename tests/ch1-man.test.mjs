// 第1章の決戦の男（2026-12-01 美術室 ART-CH1-MAN-BATTLE-20261201）：絵だけ男、数値は加入期ボスと同じ
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

test('男の相手（ch1man）は、加入期ボス（boss）と同じ動き・弱点で、絵だけ sr-ch1man', () => {
  const src = readFileSync(new URL('../battle/js/data.js', import.meta.url), 'utf8');
  const cfg = (k) => (src.match(new RegExp('^  ' + k + ': \{.*engine: \'([^\']+)\', config: (\{[^}]*\})', 'm')) || []).slice(1).join(' ');
  assert.ok(cfg('ch1man'), 'ch1man がある');
  assert.equal(cfg('ch1man'), cfg('boss'));
  assert.match(src, /ch1man: \{[^\n]*img: 'sr-ch1man'/);
  assert.ok(existsSync(new URL('../battle/img/enemies/sr-ch1man.png', import.meta.url)));
});

test('第1章の決戦（森の奥で追いつく所）の戦いは ch1man', () => {
  const m = JSON.parse(readFileSync(new URL('../data/maps/erde-deep.json', import.meta.url), 'utf8'));
  const ev = m.events.find((e) => e.id === 'story-erde-catch');
  assert.ok(ev.pages.filter((p) => p.fight).every((p) => p.fight.battle === 'ch1man'));
});
