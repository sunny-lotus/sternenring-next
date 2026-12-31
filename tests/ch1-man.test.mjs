// 第1章の決戦の男（2026-12-01 美術室 ART-CH1-MAN-BATTLE-20261201）：絵は男、動き・弱点は加入期ボスと同じ単体ボス。
// 強さは、はじめての物語の戦いなので Lv1 のナハト・ヴォルトで勝てるように（2026-12-01 サニー「はじめてだから勝てるようにしたい」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const src = readFileSync(new URL('../battle/js/data.js', import.meta.url), 'utf8');
const line = (k) => (src.match(new RegExp('^  ' + k + ': \\{.*$', 'm')) || [''])[0];

test('男の相手（ch1man）は、加入期ボスと同じ単体ボス・同じ弱点で、絵は sr-ch1man。加入期ボスの数値は変えていない', () => {
  assert.match(line('ch1man'), /engine: '単体ボス', config: \{ weak: 'daze', weak2: 'shock', speed: 66,/);
  assert.match(line('boss'), /engine: '単体ボス', config: \{ weak: 'daze', weak2: 'shock', speed: 66 \} \}/);
  assert.match(line('ch1man'), /img: 'sr-ch1man'/);
  assert.ok(existsSync(new URL('../battle/img/enemies/sr-ch1man.png', import.meta.url)));
});

test('男は、Lv1 のナハト・ヴォルトが「自動」で戦っても、ほとんど勝てる（はじめての物語の戦い）', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../tools/sim-battle.mjs', import.meta.url)), 'ch1man', '100', '1'], { encoding: 'utf8', timeout: 120000 });
  const m = r.stdout.match(/勝ち (\d+)・負け (\d+)/);
  assert.ok(m, r.stdout + r.stderr);
  assert.ok(Number(m[1]) >= 90, '100回で90回以上勝つ（' + m[1] + '）');
  assert.ok(Number(m[1]) <= 100);
});

test('第1章の決戦（1章ブックヌックで追いつく所）の戦いは ch1man', () => {
  const m = JSON.parse(readFileSync(new URL('../data/maps/erde-mori-4.json', import.meta.url), 'utf8'));
  const ev = m.events.find((e) => e.id === 'story-erde-catch');
  assert.ok(ev.pages.filter((p) => p.fight).every((p) => p.fight.battle === 'ch1man'));
});
