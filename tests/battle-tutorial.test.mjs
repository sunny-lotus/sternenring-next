// 戦いの案内と、第1章の魔法（2026-12-05 サニー「第１章で魔法は初めから使えるようにしようか」「戦闘チュートリアルを作成してほしい」）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const R = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ui = R('battle/js/ui.js'), html = R('battle/index.html'), main = R('src/main.js'), data = R('battle/js/data.js');

test('ヴォルトは第1章から魔法（小回復）を使える。ナハトは魔法を使わない', () => {
  assert.ok(data.includes("SR.starterSkills = { V: ['小回復'] };"));
  assert.ok(data.includes('if (SR.starterSkills[who] && SR.starterSkills[who].indexOf(id) >= 0) return true;'));
});

test('案内は物語の戦いだけ（森の初めての戦い・男との戦い）。手記の再戦では出ない', () => {
  assert.ok(main.includes("const TUT_OF = /** @type {Record<string, string>} */ ({ 'erde-tutorial': 'first', 'erde-boss': 'boss' });"));
  assert.ok(main.includes("${TUT_OF[b.id || ''] ? '&tut=' + TUT_OF[b.id || ''] : ''}"));
  assert.ok(ui.includes("var kind = FIELD ? FP.get('tut') : null"));
});

test('初めての戦い：攻撃 → 青いゲージ → ヴォルトの導機術 → ナハトの刀剣術 → ブレイク', () => {
  const i = ui.indexOf("var S = kind === 'first' ? ["), j = ui.indexOf('] : [', i), first = ui.slice(i, j);
  const order = ['「攻撃」しよう', '青いゲージ', 'ヴォルトの導機術', 'ナハトの刀剣術', 'ブレイクできたね'].map((t) => first.indexOf(t));
  assert.ok(order.every((n) => n > 0), order.join(','));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(first.includes("hl: '.bub[data-id=\"unique\"], .sk[data-id=\"解析\"]'"));
  assert.ok(first.includes('return B.stat.breaks > 0;'));
});

test('男との戦い：魔法が使える → 強い攻撃を受けたら魔法で回復', () => {
  const i = ui.indexOf("] : [", ui.indexOf("var S = kind === 'first' ? [")), boss = ui.slice(i, ui.indexOf('];', i));
  assert.ok(boss.includes('この世界では、魔法が使える！'));
  assert.ok(boss.includes("wait: hp70") && boss.includes("a.kind === 'heal'"));
});

test('押すボタンは内がわの金の光（斜めに切った札でも見える）', () => {
  assert.ok(html.includes('box-shadow:inset 0 0 0 3px #ffd27a,inset 0 0 24px rgba(255,210,122,.8) !important;animation:tutBub'));
  assert.ok(html.includes('#tutBox button{display:none;pointer-events:auto;align-self:flex-end;flex:none;white-space:nowrap;'));
});

test('ブレイクまでのあいだは「あと少し！」のひとこと。吹き出しは技の説明の窓の下（2026-12-05 自動改善で見て直した）', () => {
  assert.ok(ui.includes("hint: 'あと少し！ 青いゲージが0になるまで、攻撃や崩し斬りを続けよう。'"));
  assert.ok(ui.includes('box.querySelector(\'p\').textContent = hint ? s.hint : s.text;'));
  assert.ok(html.includes('#tutBox{position:absolute;left:max(2vw,12px);top:max(34vh,200px);'));
});
