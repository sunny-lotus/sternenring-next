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

test('2列に並んだ時（本棚・スマホ横）：上下は縦に、左右は同じ行の隣へ。端から先は前後の順', async () => {
  const { spatial } = await import('../src/ui/keynav.js');
  const at = (x, y) => ({ getBoundingClientRect: () => ({ left: x, top: y, width: 100, height: 40 }) });
  const g = [at(0, 0), at(120, 0), at(0, 50), at(120, 50), at(0, 100)]; /* 0 1 / 2 3 / 4 */
  assert.equal(spatial(g, 0, 'ArrowDown'), 2); assert.equal(spatial(g, 0, 'ArrowRight'), 1);
  assert.equal(spatial(g, 3, 'ArrowUp'), 1); assert.equal(spatial(g, 3, 'ArrowLeft'), 2);
  assert.equal(spatial(g, 3, 'ArrowDown'), 4, '下の行に一つだけなら、それへ');
  assert.equal(spatial(g, 1, 'ArrowRight'), -1, '右に無ければ -1（前後の順にまかせる）');
  assert.equal(spatial([{}, {}], 0, 'ArrowDown'), -1, '位置が取れない時は -1');
});

test('1列の一覧（手帳の聞き込み・本棚の縦長など）は前と同じ：上下は一つ前後、左右は向きに無いので前後の順', async () => {
  const { spatial } = await import('../src/ui/keynav.js');
  const at = (y) => ({ getBoundingClientRect: () => ({ left: 0, top: y, width: 300, height: 40 }) });
  const col = [at(0), at(50), at(100)];
  assert.equal(spatial(col, 0, 'ArrowDown'), 1); assert.equal(spatial(col, 1, 'ArrowDown'), 2); assert.equal(spatial(col, 2, 'ArrowUp'), 1);
  assert.equal(spatial(col, 1, 'ArrowRight'), -1); assert.equal(spatial(col, 2, 'ArrowDown'), -1, '端は -1 → 前の決まりで回る');
  const row = [{ getBoundingClientRect: () => ({ left: 0, top: 0, width: 60, height: 30 }) }, { getBoundingClientRect: () => ({ left: 70, top: 0, width: 60, height: 30 }) }, { getBoundingClientRect: () => ({ left: 0, top: 60, width: 200, height: 40 }) }];
  assert.equal(spatial(row, 0, 'ArrowRight'), 1, '横に並んだ札（手帳の人の札）は左右で隣'); assert.equal(spatial(row, 1, 'ArrowDown'), 2, '下の段の大きいボタンへ');
});

test('WASD は矢印と同じに選べる。Ctrl などと一緒のときは受けない', () => {
  document.activeElement = null;
  const code = (c, x = {}) => ({ ...key(c.slice(3).toLowerCase()), code: c, ...x });
  assert.ok(arrowNav(box, code('KeyS'), list)); arrowNav(box, code('KeyD'), list); assert.equal(document.activeElement.n, 1);
  arrowNav(box, code('KeyW'), list); assert.equal(document.activeElement.n, 0);
  assert.equal(arrowNav(box, code('KeyS', { ctrlKey: true }), list), false);
});
