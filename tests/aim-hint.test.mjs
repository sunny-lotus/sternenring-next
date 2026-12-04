// 攻撃先のボタンに合わせたら、その敵の名札を金色に光らせる（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('攻撃先の名札が光る', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.match(ui, /function aimHint\(el\) \{/);
  assert.match(ui, /el\.scrollIntoView\(\{ block: 'nearest' \}\); \}\r?\n      aimHint\(el\);/);
  assert.ok(ui.includes("document.getElementById('u-' + id); if (u) { u.classList.add('aimed');"));
  assert.ok(html.includes('#battle.hd .hdu.aimed .lab .nm{'));
});

test('攻撃先の足もとの陣も金色に（2026-12-04）', async () => {
  const st = await readFile(new URL('../battle/js/stage3d.js', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  assert.ok(st.includes('const aimd = s.target && !s.down && aimedId === id;'));
  assert.ok(st.includes('u.rn.material.color.setHex(aimd ? 0xffd27a : u.rnC0);'));
  assert.match(st, /SR\.stage3d = \{[^}]*\baim,/);
  assert.ok(ui.includes('SR.stage3d.aim(u ? id : null);'));
});

test('画面の敵に合わせたら、同じ名前のボタンも光る（2026-12-04）', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes("ev.target.closest('.hdu.pickable'); if (hu) t = document.querySelector('#panel [data-act=\"target\"][data-id=\"' + hu.id.slice(2) + '\"]');"));
  assert.ok(ui.includes("if (u) { u.classList.add('aimed'); el.classList.add('aimed');"));
  assert.ok(html.includes('#battle.hd #panel .tgt.focus,#battle.hd #panel .tgt.aimed{'));
});

test('行動順の帯の札にも印（2026-12-04）', async () => {
  const ui = await readFile(new URL('../battle/js/ui.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes(`document.querySelectorAll('#order .oc[data-u="' + id + '"]').forEach(function (c) { c.classList.add('aimed'); });`));
  assert.ok(ui.includes("'#battle .hdu.aimed, #panel .tgt.aimed, #order .oc.aimed'"));
  assert.ok(html.includes('#battle.hd #order .oc.aimed{border-color:#ffd27a!important;'));
});

test('合わせている時は、その敵の見込みだけ（2026-12-04）', async () => {
  const html = await readFile(new URL('../battle/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('#battle.hd:has(.hdu.aimed) .hdu.enemy:not(.aimed) .lab .est{display:none}'));
});
