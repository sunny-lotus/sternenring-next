// 戦いのページを ?mute=1 で直接開いても鳴らさない（2026-12-01 サニー「夜は音消してくれ」）。音の出ない Node の中で、data.js と sound.js を読んで確かめる
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function load(search) {
  const mem = {}, store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Boolean, Set, Map, Error, isFinite, parseFloat, parseInt, URLSearchParams, URL, RegExp, Promise, Symbol, WeakMap, setTimeout: () => 0, clearTimeout: () => 0 };
  ctx.window = ctx; ctx.self = ctx; ctx.localStorage = store; ctx.location = { search }; ctx.parent = ctx; ctx.navigator = { userAgent: 'node' };
  ctx.document = { createElement: () => ({ style: {}, getContext: () => null, setAttribute() {}, appendChild() {}, addEventListener() {} }), getElementById: () => null, querySelector: () => null, addEventListener() {}, body: { classList: { add() {}, remove() {}, contains: () => false } } };
  vm.createContext(ctx);
  for (const f of ['data.js', 'sound.js']) vm.runInContext(readFileSync(new URL('../battle/js/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
  return ctx.SR.sound.state();
}

test('?mute=1 なら、曲も効果音も鳴らさない（直接開いても、フィールドから開いても）', () => {
  assert.deepEqual({ ...load('?mute=1') }, { ...load('?mute=1'), se: false, bgm: false });
  const s1 = load('?mute=1'), s2 = load('?field=1&mute=1'), s0 = load('');
  assert.equal(s1.se, false); assert.equal(s1.bgm, false);
  assert.equal(s2.se, false); assert.equal(s2.bgm, false);
  assert.equal(s0.bgm, true, 'ふだんは鳴る');
});

test('フィールドを ?mute=1 で開いたら、戦い・メニューの iframe にも mute=1 を付ける', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const muteQ = params\.get\('mute'\) === '1' \? '&mute=1' : '';/);
  assert.equal((main.match(/\$\{muteQ\}|\+ muteQ \+/g) || []).length, 3, '戦い・予備のメニュー・メニューの3つ');
  assert.equal((main.match(/battle\/index\.html\?field=1/g) || []).length, 3, 'battle/ を開く所は3つだけ');
});
