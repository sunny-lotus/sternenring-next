// 手帳・本棚の矢印選び（2026-11-30）：前後へ回る・何も選んでいないときは端から・Enter は選んだボタンを押す
import test from 'node:test';
import assert from 'node:assert/strict';
class Btn { constructor(n) { this.n = n; this.disabled = false; this.clicked = 0; } focus() { globalThis.document.activeElement = this; } click() { this.clicked++; } }
globalThis.HTMLButtonElement = Btn;
globalThis.document = { activeElement: null };
const { arrowNav } = await import('../src/ui/keynav.js');
const bs = [new Btn(0), new Btn(1), new Btn(2)];
const box = { contains: (b) => bs.includes(b) };
const key = (k, repeat = false) => ({ key: k, repeat, preventDefault() {} });
const list = () => bs;

test('矢印：下で最初から、端で回る、上で戻る。ほかのキーは受けない', () => {
  assert.ok(arrowNav(box, key('ArrowDown'), list)); assert.equal(document.activeElement.n, 0);
  arrowNav(box, key('ArrowRight'), list); arrowNav(box, key('ArrowDown'), list); assert.equal(document.activeElement.n, 2);
  arrowNav(box, key('ArrowDown'), list); assert.equal(document.activeElement.n, 0, '端で回る');
  arrowNav(box, key('ArrowUp'), list); assert.equal(document.activeElement.n, 2);
  assert.equal(arrowNav(box, key('a'), list), false);
});

test('Enter：選んだボタンを一度だけ押す。押しっぱなしのくり返しや、選んでいないときは押さない', () => {
  document.activeElement = bs[1];
  assert.ok(arrowNav(box, key('Enter'), list)); arrowNav(box, key('Enter', true), list); assert.equal(bs[1].clicked, 1);
  document.activeElement = null; assert.equal(arrowNav(box, key('Enter'), list), false);
});
