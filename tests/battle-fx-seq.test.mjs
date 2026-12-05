// 2026-12-05 美術室 戦い_エフェクト_v01（ART-BATTLE-FX-20261205）：ブレイクと回復の4枚の連番
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const R = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('ブレイク・回復は美術室の連番（時間は美術室の候補どおり）', () => {
  const fx = R('battle/js/fx.js');
  assert.ok(fx.includes("var SEQ = { break: { f: 'break_0', ms: [70, 80, 110, 140] }, heal: { f: 'heal_0', ms: [110, 130, 130, 150] }, open: { f: 'seizu_open_0', ms: [70, 80, 110, 140] } };"));
  assert.ok(fx.includes("seq('break', p.x, p.y,"));
  assert.ok(R('battle/js/ui.js').includes('if (!f.revive && F.healGlow) F.healGlow(el);'));
  for (const n of ['break', 'heal']) for (let i = 1; i <= 4; i++) assert.ok(existsSync(new URL(`../battle/img/fx/${n}_0${i}.webp`, import.meta.url)));
});

test('連番はふつうの重ね方に、ふちの光をそえる（暗い森でも見える）', () => {
  const h = R('battle/index.html');
  assert.ok(h.includes('#fxLayer .fxseq{position:absolute;'));
  assert.ok(!h.includes('#fxLayer .fxseq{position:absolute;width:var(--sz);height:var(--sz);transform:translate(-50%,-50%);pointer-events:none;mix-blend-mode:screen'));
});

test('星図：星・金のひび・綻びが開く光は美術室の絵', () => {
  const ui = R('battle/js/ui.js'), h = R('battle/index.html'), fx = R('battle/js/fx.js');
  assert.ok(ui.includes('<img class="off" src="img/fx/seizu_star_unlit.webp" alt=""><img class="on" src="img/fx/seizu_star_lit.webp" alt="">'));
  assert.ok(h.includes('background:url(img/fx/seizu_crack_gold.webp) center / contain no-repeat;'));
  assert.ok(ui.includes("if (f.seizu === 'heat' && F.seizuOpen) { F.seizuOpen(el);"));
  assert.ok(fx.includes("seq('open', p.x, p.y,"));
});
