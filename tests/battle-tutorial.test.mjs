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
  const order = ['[[攻撃]] を選んでみよう', '{{青いブレイクゲージ}}', 'ヴォルトの導機術', 'ナハトの刀剣術', '<<ブレイク成功！>>'].map((t) => first.indexOf(t));
  assert.ok(order.every((n) => n > 0), order.join(','));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(first.includes("hl: '.bub[data-id=\"unique\"], .sk[data-id=\"解析\"]'"));
  assert.ok(first.includes('return B.stat.breaks > 0;'));
});

test('男との戦い：魔法が使える → 強い攻撃を受けたら魔法で回復', () => {
  const i = ui.indexOf("] : [", ui.indexOf("var S = kind === 'first' ? [")), boss = ui.slice(i, ui.indexOf('];', i));
  assert.ok(boss.includes('ヴォルトは魔法も使えるよ。'));
  assert.ok(boss.includes("wait: hp70") && boss.includes("a.kind === 'heal'"));
});

test('押すボタンは内がわの金の光（斜めに切った札でも見える）', () => {
  assert.ok(html.includes('box-shadow:inset 0 0 0 3px #ffd27a,inset 0 0 24px rgba(255,210,122,.8) !important;animation:tutBub'));
});

test('ブレイクまでのあいだは「あと少し！」のひとこと（暗くしない）。案内の間は技の説明の窓を出さない', () => {
  assert.ok(ui.includes(String.raw`hint: 'あと少し！ [[攻撃]] や [[' + nm('崩し斬り') + ']] で、\n{{青いゲージ}}を0にしよう。'`));
  assert.ok(ui.includes("box.querySelector('p').innerHTML = fmt(hint ? s.hint : s.text);"));
  assert.ok(ui.includes("if (hint) { place(null); box.setAttribute('data-side', 'none'); return; }"));
  assert.ok(html.includes('body:has(#tutBox.on) #tip{display:none !important}'));
});

// 2026-12-05 サニー「チュートリアルはその選択以外できないように」「注目してほしいところ以外を暗くして、その隣にライオンが指さして説明」「ライオンの鬣、全部見えるように」
test('注目する所のほかは暗幕。押せるのはその札と「わかった」だけ', () => {
  assert.ok(html.includes('#tutDim{position:fixed;z-index:9000;'));
  assert.ok(html.includes('box-shadow:0 0 0 200vmax rgba(6,6,16,.66)'));
  assert.ok(ui.includes("lock = Array.prototype.slice.call(document.querySelectorAll('#panel button, #battle .hdrow button')).filter(function (b) { return !b.disabled && !(s.hl && b.matches(s.hl)); });"));
  assert.ok(ui.includes('function unlock() { if (lock) lock.forEach(function (e) { e.disabled = false; }); lock = null; }'));
  assert.ok(ui.includes("var pick = st.mode === 'target';"), '狙いを選ぶ場面は閉じない');
});

test('ライオンは全身（たてがみが全部見える）で、注目する所のとなりから矢印でさす。動く敵は追いかける', () => {
  assert.ok(ui.includes('<img src="../assets/ui/guide/lion_full.webp" alt="">'));
  assert.ok(ui.includes('<i class="ar" aria-hidden="true"></i>'));
  assert.ok(ui.includes("else if (r.left > W * .55) { x = r.left - bw - 14;"));
  assert.ok(ui.includes('follow = setInterval(function () {'));
  assert.ok(ui.includes("{ who: 'V', text: 'ヴォルトは魔法も使えるよ。"), '魔法の説明はヴォルトの番に、魔法の札をさす');
});

// 2026-12-05 サニー「ライオンのテキストが単調だから見やすく」＋シナリオ室の文差分 v01
test('案内の文：押す札・技は金の札、ゲージ・HP は青、ブレイクは赤金。2行まで', () => {
  assert.ok(ui.includes(String.raw`.replace(/\[\[(.+?)\]\]/g, '<b class="tk">$1</b>')`));
  assert.ok(ui.includes(String.raw`text: '{{HP}}が減ったね。\nヴォルトの魔法 [[' + nm('小回復') + ']] で回復しよう。'`));
  assert.ok(html.includes('#tutBox p .tk{'));
  assert.ok(html.includes('#tutBox p .tg{color:#1f6fc4;'));
  assert.ok(html.includes('#tutBox p .tb{color:#c0392b;'));
});
